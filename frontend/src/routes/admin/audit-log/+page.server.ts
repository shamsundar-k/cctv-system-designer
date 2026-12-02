import { requireAdmin } from '../../../lib/server/authorization';
import { pool } from '../../../lib/server/db';
import type { PageServerLoad } from './$types';

type AuditEntry = {
	id: string;
	action: string;
	actorUsername: string | null;
	targetUsername: string | null;
	details: Record<string, unknown>;
	createdAt: Date;
};

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals.user);
	const result = await pool.query<AuditEntry>(
		`SELECT id::text, action, actor_username AS "actorUsername",
			target_username AS "targetUsername", details, created_at AS "createdAt"
		 FROM admin_audit_log
		 ORDER BY created_at DESC
		 LIMIT 200`
	);
	return { entries: result.rows };
};
