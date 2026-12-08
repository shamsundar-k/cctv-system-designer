import { requireAdmin } from '#lib/server/authorization.ts';
import { loadCatalog, setModelStatus } from '#lib/server/camera-catalog.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	requireAdmin(locals.user);
	return loadCatalog(url.searchParams, true);
};

export const actions: Actions = {
	setStatus: ({ locals, request }) => setModelStatus(locals, request)
};
