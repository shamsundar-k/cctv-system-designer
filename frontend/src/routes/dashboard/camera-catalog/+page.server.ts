import { requireUser } from '#lib/server/authorization.ts';
import { loadCatalog } from '#lib/server/camera-catalog.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	requireUser(locals.user);
	return loadCatalog(url.searchParams);
};
