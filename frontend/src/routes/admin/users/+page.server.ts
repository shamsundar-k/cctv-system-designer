import { fail } from '@sveltejs/kit';
import { requireAdmin } from '../../../lib/server/authorization';
import { pool } from '../../../lib/server/db';
import type { Actions, PageServerLoad } from './$types';

type ManagedUser = {
	id: string;
	username: string;
	email: string | null;
	role: App.UserRole;
	isActive: boolean;
	createdAt: Date;
};

type LockedUser = {
	id: string;
	username: string;
	role: App.UserRole;
	is_active: boolean;
};

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals.user);
	const result = await pool.query<ManagedUser>(
		`SELECT id::text, username, email, role, is_active AS "isActive", created_at AS "createdAt"
		 FROM users
		 ORDER BY created_at DESC, id DESC`
	);

	return { users: result.rows };
};

export const actions: Actions = {
	updateAccess: async ({ request, locals }) => {
		const actor = requireAdmin(locals.user);
		const data = await request.formData();
		const userId = String(data.get('userId') ?? '');
		const role = String(data.get('role') ?? '');
		const isActive = data.get('isActive') === 'on';

		if (!/^\d+$/.test(userId) || (role !== 'admin' && role !== 'user')) {
			return fail(400, { message: 'Invalid account update.' });
		}
		if (userId === actor.id) {
			return fail(400, { message: 'You cannot change your own role or account status.' });
		}

		const client = await pool.connect();
		try {
			await client.query('BEGIN');
			// Serialize access changes and re-check the actor inside the transaction. This
			// prevents two administrators from concurrently removing each other's access.
			await client.query(`SELECT pg_advisory_xact_lock(hashtext('admin_user_access'))`);
			const actorResult = await client.query(
				`SELECT id
				 FROM users
				 WHERE id = $1 AND role = 'admin' AND is_active = TRUE
				 FOR UPDATE`,
				[actor.id]
			);
			if (!actorResult.rowCount) {
				await client.query('ROLLBACK');
				return fail(403, { message: 'Your administrator access has changed. Sign in again.' });
			}
			const targetResult = await client.query<LockedUser>(
				`SELECT id::text, username, role, is_active
				 FROM users
				 WHERE id = $1
				 FOR UPDATE`,
				[userId]
			);
			const target = targetResult.rows[0];
			if (!target) {
				await client.query('ROLLBACK');
				return fail(404, { message: 'That account no longer exists.' });
			}

			if (target.role === role && target.is_active === isActive) {
				await client.query('ROLLBACK');
				return { success: true, message: `No changes were needed for ${target.username}.` };
			}

			if (target.role === 'admin' && target.is_active && (role !== 'admin' || !isActive)) {
				const adminCount = await client.query<{ count: number }>(
					`SELECT COUNT(*)::int AS count
					 FROM users
					 WHERE role = 'admin' AND is_active = TRUE`
				);
				if (adminCount.rows[0].count <= 1) {
					await client.query('ROLLBACK');
					return fail(400, { message: 'The final active administrator cannot be demoted or disabled.' });
				}
			}

			await client.query(`UPDATE users SET role = $1, is_active = $2 WHERE id = $3`, [role, isActive, userId]);

			if (!isActive) {
				await client.query(`DELETE FROM user_sessions WHERE user_id = $1`, [userId]);
			}

			await client.query(
				`INSERT INTO admin_audit_log
					(actor_user_id, actor_username, target_user_id, target_username, action, details)
				 VALUES ($1, $2, $3, $4, 'update_user_access', $5::jsonb)`,
				[
					actor.id,
					actor.username,
					userId,
					target.username,
					JSON.stringify({
						previousRole: target.role,
						newRole: role,
						previousStatus: target.is_active ? 'active' : 'inactive',
						newStatus: isActive ? 'active' : 'inactive'
					})
				]
			);

			await client.query('COMMIT');
			return { success: true, message: `Access updated for ${target.username}.` };
		} catch (error) {
			await client.query('ROLLBACK');
			console.error('Unable to update user access', error);
			return fail(500, { message: 'The account could not be updated. Please try again.' });
		} finally {
			client.release();
		}
	}
};
