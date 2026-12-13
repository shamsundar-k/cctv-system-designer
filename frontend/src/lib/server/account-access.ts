import type { PoolClient } from 'pg';
import { pool } from './db';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

const accountColumns = `u.id::text, u.username, u.role, u.is_active AS "isActive",
	u.approval_status AS "approvalStatus", u.rejection_reason AS "rejectionReason",
	u.password_hash AS "passwordHash"`;

type Account = {
	id: string;
	username: string;
	role: App.UserRole;
	isActive: boolean;
	approvalStatus: ApprovalStatus;
	rejectionReason: string | null;
	passwordHash: string;
};

export async function findAccount(identifier: string) {
	const result = await pool.query<Account & {
		resetIssued: boolean;
		temporaryPasswordHash: string | null;
	}>(`SELECT ${accountColumns},
		(r.temporary_password_hash IS NOT NULL) AS "resetIssued",
		CASE WHEN r.temporary_password_expires_at > NOW() AND r.recovery_token_hash IS NULL
			THEN r.temporary_password_hash END AS "temporaryPasswordHash"
		FROM users u LEFT JOIN password_reset_requests r ON r.user_id = u.id
		WHERE LOWER(u.username) = LOWER($1) OR LOWER(u.email) = LOWER($1)
		LIMIT 2`, [identifier]);

	return result.rows.length === 1 ? result.rows[0] : null;
}

export async function lockAccount(client: PoolClient, id: string) {
	const result = await client.query<Account>(
		`SELECT ${accountColumns} FROM users u WHERE u.id = $1 FOR UPDATE`, [id]
	);
	return result.rows[0] ?? null;
}

export async function revokeUserSessions(client: PoolClient, userId: string) {
	await client.query('DELETE FROM user_sessions WHERE user_id = $1', [userId]);
}
