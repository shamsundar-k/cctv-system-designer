import { requireAdmin } from '#lib/server/authorization.ts';
import { loadModel, setModelStatus } from '#lib/server/camera-catalog.ts';
import { estimateModelSensor } from '#lib/cameras/sensor-estimate.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	requireAdmin(locals.user);
	const model = await loadModel(params.id, true);
	const canSimulate = model.is_active && model.make_is_active && estimateModelSensor(model) !== null;
	return { model, id: params.id, canSimulate };
};

export const actions: Actions = {
	setStatus: ({ locals, request, params }) => setModelStatus(locals, request, params.id)
};
