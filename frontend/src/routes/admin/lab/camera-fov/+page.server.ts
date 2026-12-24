import { requireAdmin } from '#lib/server/authorization.ts';
import { loadFovLenses } from '#lib/server/fov-lenses.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	requireAdmin(locals.user);
	return loadFovLenses();
};
