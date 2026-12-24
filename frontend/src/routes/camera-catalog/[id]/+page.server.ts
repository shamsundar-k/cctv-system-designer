import { loadModel } from '#lib/server/camera-catalog.ts';
import { estimateModelSensor } from '#lib/cameras/sensor-estimate.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const model = await loadModel(params.id);
	return { model, canSimulate: estimateModelSensor(model) !== null };
};
