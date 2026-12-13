import { randomBytes } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import type { PoolClient } from 'pg';
import { lockAccount, revokeUserSessions } from './account-access';
import { hashToken } from './auth';
import { pool, withTransaction } from './db';

const RECOVERY_COOKIE = 'cctv_recovery';
const RECOVERY_PATH = '/change-password';

export async function requestPasswordReset(userId: string | null) {
	await pool.query(
		`WITH eligible AS (
			SELECT id FROM users
			WHERE id = $1 AND role = 'user' AND is_active AND approval_status = 'approved'
			FOR UPDATE
		)
		INSERT INTO password_reset_requests (user_id)
		SELECT id FROM eligible ON CONFLICT (user_id) DO NOTHING`, [userId]
	);
}

export async function isResetIssued(client: PoolClient, userId: string) {
	const result = await client.query(
		`SELECT 1 FROM password_reset_requests
		 WHERE user_id = $1 AND temporary_password_hash IS NOT NULL`, [userId]
	);
	return Boolean(result.rowCount);
}

export async function startRecovery(client: PoolClient, userId: string, verifiedHash: string) {
	const token = randomBytes(32).toString('base64url');
	const result = await client.query<{ maxAgeSeconds: number }>(
		`UPDATE password_reset_requests
		 SET recovery_token_hash = $3,
			recovery_expires_at = LEAST(temporary_password_expires_at, statement_timestamp() + INTERVAL '20 minutes')
		 WHERE user_id = $1 AND temporary_password_hash = $2
			AND temporary_password_expires_at > statement_timestamp() AND recovery_token_hash IS NULL
		 RETURNING CEIL(EXTRACT(EPOCH FROM recovery_expires_at - statement_timestamp()))::integer AS "maxAgeSeconds"`,
		[userId, verifiedHash, hashToken(token)]
	);
	return result.rows[0] ? { token, maxAgeSeconds: result.rows[0].maxAgeSeconds } : null;
}

type Recovery = { id: string; userId: string; temporaryPasswordHash: string };

export async function getRecovery(cookies: Cookies) {
	const token = cookies.get(RECOVERY_COOKIE);
	if (!token) return null;

	const result = await pool.query<Recovery>(
		`SELECT r.id::text, r.user_id::text AS "userId",
			r.temporary_password_hash AS "temporaryPasswordHash"
		 FROM password_reset_requests r JOIN users u ON u.id = r.user_id
		 WHERE r.recovery_token_hash = $1 AND r.recovery_expires_at > NOW()
			AND u.role = 'user' AND u.is_active AND u.approval_status = 'approved'`,
		[hashToken(token)]
	);

	return result.rows[0] ?? null;
}

export async function completeRecovery(cookies: Cookies, recovery: Recovery, newHash: string) {
	const token = cookies.get(RECOVERY_COOKIE);
	if (!token) return false;

	return withTransaction(async (client) => {
		const account = await lockAccount(client, recovery.userId);
		if (!account?.isActive || account.role !== 'user' || account.approvalStatus !== 'approved') {
			return false;
		}

		const removed = await client.query(
			`DELETE FROM password_reset_requests
			 WHERE id = $1 AND user_id = $2 AND recovery_token_hash = $3
				AND recovery_expires_at > statement_timestamp() AND temporary_password_hash = $4`,
			[recovery.id, recovery.userId, hashToken(token), recovery.temporaryPasswordHash]
		);
		if (!removed.rowCount) return false;

		await client.query('UPDATE users SET password_hash = $1 WHERE id = $2', [newHash, recovery.userId]);
		await revokeUserSessions(client, recovery.userId);
		return true;
	});
}

export function setRecoveryCookie(cookies: Cookies, session: { token: string; maxAgeSeconds: number }, secure: boolean) {
	cookies.set(RECOVERY_COOKIE, session.token, {
		path: RECOVERY_PATH,
		httpOnly: true,
		sameSite: 'lax',
		secure,
		maxAge: session.maxAgeSeconds
	});
}

export function clearRecoveryCookie(cookies: Cookies) {
	cookies.delete(RECOVERY_COOKIE, { path: RECOVERY_PATH });
}
