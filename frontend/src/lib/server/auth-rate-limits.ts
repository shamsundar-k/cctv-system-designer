import { hashToken } from './auth';
import { pool } from './db';

type AuthAction = 'login' | 'forgot-password' | 'change-password';
let nextCleanup = 0;

export async function allowAuthAttempt(action: AuthAction, subject: string, limit: number) {
	const result = await pool.query<{ attempts: number }>(
		`INSERT INTO auth_rate_limit_buckets (action, subject_hash, window_started_at, attempts)
		 VALUES ($1, $2, date_bin(INTERVAL '15 minutes', NOW(), TIMESTAMPTZ '2000-01-01 UTC'), 1)
		 ON CONFLICT (action, subject_hash, window_started_at) DO UPDATE
		 SET attempts = LEAST(auth_rate_limit_buckets.attempts + 1, $3::integer + 1)
		 RETURNING attempts`,
		[action, hashToken(subject), limit]
	);

	if (Date.now() >= nextCleanup) {
		nextCleanup = Date.now() + 15 * 60 * 1000;
		try {
			await pool.query(`DELETE FROM auth_rate_limit_buckets
				WHERE window_started_at < NOW() - INTERVAL '1 day'`);
		} catch (error) {
			console.error('Unable to prune authentication rate limits', error);
		}
	}

	return result.rows[0].attempts <= limit;
}
