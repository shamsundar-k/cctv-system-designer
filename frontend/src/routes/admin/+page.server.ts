import { requireAdmin } from '../../lib/server/authorization';
import { pool } from '../../lib/server/db';
import type { PageServerLoad } from './$types';

type Summary = { totalUsers: number; activeUsers: number; administrators: number };
type AuditEntry = {
	id: string;
	action: string;
	actorUsername: string | null;
	targetUsername: string | null;
	createdAt: Date;
};

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals.user);

	const [summaryResult, auditResult] = await Promise.all([
		pool.query<Summary>(
			`SELECT
				COUNT(*)::int AS "totalUsers",
				COUNT(*) FILTER (WHERE is_active)::int AS "activeUsers",
				COUNT(*) FILTER (WHERE role = 'admin' AND is_active)::int AS administrators
			 FROM users`
		),
		pool.query<AuditEntry>(
			`SELECT id::text, action, actor_username AS "actorUsername",
				target_username AS "targetUsername", created_at AS "createdAt"
			 FROM admin_audit_log
			 ORDER BY created_at DESC
			 LIMIT 8`
		)
	]);

	return { summary: summaryResult.rows[0], recentActivity: auditResult.rows };
};
