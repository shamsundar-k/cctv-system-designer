import { requireUser } from '#lib/server/authorization.ts';
import { loadModel } from '#lib/server/camera-catalog.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	requireUser(locals.user);
	return { model: await loadModel(params.id) };
};
