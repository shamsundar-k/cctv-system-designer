import { requireAdmin } from '#lib/server/authorization.ts';
import { loadModel, setModelStatus } from '#lib/server/camera-catalog.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	requireAdmin(locals.user);
	return { model: await loadModel(params.id, true), id: params.id };
};

export const actions: Actions = {
	setStatus: ({ locals, request, params }) => setModelStatus(locals, request, params.id)
};
