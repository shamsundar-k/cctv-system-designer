import { randomBytes } from 'node:crypto';
import { fail } from '@sveltejs/kit';
import argon2 from 'argon2';
import type { PoolClient } from 'pg';
import { lockAccount, revokeUserSessions, type ApprovalStatus } from '#lib/server/account-access.ts';
import { requireAdmin } from '#lib/server/authorization.ts';
import { pool, withTransaction } from '#lib/server/db.ts';
import { isResetIssued } from '#lib/server/password-recovery.ts';
import type { Actions, PageServerLoad } from './$types';

type ManagedUser = {
	id: string;
	username: string;
	email: string | null;
	role: App.UserRole;
	isActive: boolean;
	createdAt: Date;
	approvalStatus: ApprovalStatus;
	rejectionReason: string | null;
};

type ResetRequest = {
	id: string;
	userId: string;
	username: string;
	email: string | null;
	requestedAt: Date;
	expiresAt: Date | null;
	resetStatus: 'pending' | 'issued' | 'in_progress' | 'expired';
};

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals.user);
	const [users, resets] = await Promise.all([
		pool.query<ManagedUser>(
			`SELECT id::text, username, email, role, is_active AS "isActive", created_at AS "createdAt",
				approval_status AS "approvalStatus", rejection_reason AS "rejectionReason"
			 FROM users ORDER BY created_at DESC, id DESC`
		),
		pool.query<ResetRequest>(
			`SELECT r.id::text, r.user_id::text AS "userId", u.username, u.email,
				r.requested_at AS "requestedAt", r.temporary_password_expires_at AS "expiresAt",
				CASE
					WHEN r.temporary_password_hash IS NULL THEN 'pending'
					WHEN r.temporary_password_expires_at <= NOW() OR r.recovery_expires_at <= NOW() THEN 'expired'
					WHEN r.recovery_token_hash IS NOT NULL THEN 'in_progress'
					ELSE 'issued'
				END AS "resetStatus"
			 FROM password_reset_requests r JOIN users u ON u.id = r.user_id
			 WHERE u.role = 'user' AND u.is_active AND u.approval_status = 'approved'
			 ORDER BY (r.temporary_password_hash IS NULL) DESC, r.requested_at, r.id`
		)
	]);
	return {
		users: users.rows,
		pendingUsers: users.rows.filter((user) => user.approvalStatus === 'pending').reverse(),
		resetRequests: resets.rows
	};
};

function validId(id: string) {
	return /^[1-9][0-9]{0,18}$/.test(id) && BigInt(id) <= 9223372036854775807n;
}

async function withAdminAccount<T>(
	actor: App.User,
	userId: string,
	update: (client: PoolClient, target: NonNullable<Awaited<ReturnType<typeof lockAccount>>>) => Promise<T>
) {
	try {
		return await withTransaction(async (client) => {
			// Keep actor and target checks serialized with other admin access actions.
			await client.query(`SELECT pg_advisory_xact_lock(hashtext('admin_user_access'))`);
			const currentActor = await lockAccount(client, actor.id);
			if (!currentActor?.isActive || currentActor.role !== 'admin' || currentActor.approvalStatus !== 'approved') {
				return fail(403, { message: 'Your administrator access has changed. Sign in again.' });
			}

			const target = await lockAccount(client, userId);
			if (!target) return fail(404, { message: 'That account no longer exists.' });

			return update(client, target);
		});
	} catch (error) {
		console.error('Unable to update the user account', error);
		return fail(500, { message: 'The account could not be updated. Please try again.' });
	}
}

async function audit(
	client: PoolClient,
	actor: App.User,
	target: { id: string; username: string },
	action: string,
	details: Record<string, unknown>
) {
	await client.query(
		`INSERT INTO admin_audit_log (actor_user_id, actor_username, target_user_id, target_username, action, details)
		 VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
		[actor.id, actor.username, target.id, target.username, action, JSON.stringify(details)]
	);
}

export const actions: Actions = {
	updateAccess: async ({ request, locals }) => {
		const actor = requireAdmin(locals.user);
		const data = await request.formData();
		const userId = String(data.get('userId') ?? '');
		const role = data.get('role');
		const isActive = data.get('isActive') === 'on';

		if (!validId(userId) || (role !== 'admin' && role !== 'user')) {
			return fail(400, { message: 'Invalid account update.' });
		}
		if (userId === actor.id) {
			return fail(400, { message: 'You cannot change your own role or account status.' });
		}

		return withAdminAccount(actor, userId, async (client, target) => {
			if (target.approvalStatus !== 'approved') {
				return fail(409, { message: 'Only approved accounts can have their access updated.' });
			}
			if (target.role === role && target.isActive === isActive) {
				return { success: true, message: `No changes were needed for ${target.username}.` };
			}
			if (target.role === 'admin' && target.isActive && (role !== 'admin' || !isActive)) {
				const adminCount = await client.query<{ count: number }>(
					`SELECT COUNT(*)::int AS count FROM users
					 WHERE role = 'admin' AND is_active AND approval_status = 'approved'`
				);
				if (adminCount.rows[0].count <= 1) {
					return fail(400, { message: 'The final active administrator cannot be demoted or disabled.' });
				}
			}

			if (role === 'admin' && target.role !== 'admin') {
				if (await isResetIssued(client, userId)) {
					return fail(409, { message: 'The user must finish their password reset before being promoted.' });
				}
				await client.query('DELETE FROM password_reset_requests WHERE user_id = $1', [userId]);
			}

			await client.query('UPDATE users SET role = $1, is_active = $2 WHERE id = $3', [role, isActive, userId]);
			if (!isActive) {
				await revokeUserSessions(client, userId);
				await client.query(
					`UPDATE password_reset_requests
					 SET temporary_password_expires_at = LEAST(temporary_password_expires_at, NOW()),
						recovery_expires_at = CASE WHEN recovery_token_hash IS NOT NULL
							THEN LEAST(recovery_expires_at, NOW()) END
					 WHERE user_id = $1 AND temporary_password_hash IS NOT NULL`,
					[userId]
				);
			}

			await audit(client, actor, target, 'update_user_access', {
				previousRole: target.role,
				newRole: role,
				previousStatus: target.isActive ? 'active' : 'inactive',
				newStatus: isActive ? 'active' : 'inactive'
			});
			return { success: true, message: `Access updated for ${target.username}.` };
		});
	},

	reviewRegistration: async ({ request, locals }) => {
		const actor = requireAdmin(locals.user);
		const data = await request.formData();
		const userId = String(data.get('userId') ?? '');
		const decision = data.get('decision');
		const reason = String(data.get('reason') ?? '').trim();

		if (!validId(userId) || (decision !== 'approve' && decision !== 'reject')) {
			return fail(400, { message: 'Invalid registration review.' });
		}
		const approved = decision === 'approve';
		if (!approved && (!reason || [...reason].length > 500 || reason.includes('\0'))) {
			return fail(400, { message: 'Enter a rejection reason between 1 and 500 characters.' });
		}

		return withAdminAccount(actor, userId, async (client, target) => {
			if (target.approvalStatus !== 'pending') {
				return fail(409, { message: 'This registration has already been reviewed.' });
			}

			await client.query(
				`UPDATE users SET approval_status = $1, is_active = $2, rejection_reason = $3 WHERE id = $4`,
				[approved ? 'approved' : 'rejected', approved, approved ? null : reason, userId]
			);
			await audit(client, actor, target, approved ? 'approve_registration' : 'reject_registration',
				approved ? {} : { reason });
			return { success: true, message: `${approved ? 'Approved' : 'Rejected'} registration for ${target.username}.` };
		});
	},

	issuePasswordReset: async ({ request, locals }) => {
		const actor = requireAdmin(locals.user);
		const data = await request.formData();
		const userId = String(data.get('userId') ?? '');
		const requestId = String(data.get('requestId') ?? '');
		if (!validId(userId) || !validId(requestId) || data.get('identityVerified') !== 'on') {
			return fail(400, { message: 'Confirm you have verified the account holder’s identity.' });
		}

		return withAdminAccount(actor, userId, async (client, target) => {
			if (target.role !== 'user' || !target.isActive || target.approvalStatus !== 'approved') {
				return fail(409, { message: 'This account is no longer eligible for a password reset.' });
			}

			const previous = await client.query<{ requested_at: Date; reissued: boolean }>(
				`DELETE FROM password_reset_requests WHERE id = $1 AND user_id = $2
				 RETURNING requested_at, temporary_password_hash IS NOT NULL AS reissued`,
				[requestId, userId]
			);
			if (!previous.rowCount) return fail(409, { message: 'This reset request has changed. Review the current request.' });

			const temporaryPassword = randomBytes(24).toString('base64url');
			const hash = await argon2.hash(temporaryPassword);
			await client.query(
				`INSERT INTO password_reset_requests (user_id, requested_at, temporary_password_hash, temporary_password_expires_at)
				 VALUES ($1, $2, $3, NOW() + INTERVAL '24 hours')`,
				[userId, previous.rows[0].requested_at, hash]
			);
			await revokeUserSessions(client, userId);
			await audit(client, actor, target, 'issue_password_reset', { reissued: previous.rows[0].reissued });

			return {
				success: true,
				message: `Temporary password issued for ${target.username}.`,
				temporaryPassword
			};
		});
	}
};
