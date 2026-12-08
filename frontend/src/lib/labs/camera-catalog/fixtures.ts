import { catalogFilters, type CameraModelDetails, type CameraModelSummary } from '#lib/cameras/catalog.ts';

export const base = '/admin/lab/camera-catalog';
export const sampleMakes = [{ id: '1', name: 'AXIS' }, { id: '2', name: 'HIKVISION' }];

const samples: CameraModelSummary[] = [
	{ id: '1', make_id: '1', make_name: 'AXIS', model: 'DEMO-DOME', resolution_mp: '2', resolution_x: 1920, resolution_y: 1080, is_active: true },
	{ id: '2', make_id: '2', make_name: 'HIKVISION', model: 'DEMO-BULLET', resolution_mp: '4', resolution_x: 2560, resolution_y: 1440, is_active: true }
];

export function sampleCatalog(params: Pick<URLSearchParams, "get">) {
	const { q, make } = catalogFilters(params);
	return samples.filter((model) =>
		(!make || model.make_id === make) && `${model.make_name} ${model.model}`.toLowerCase().includes(q.toLowerCase()));
}

export function sampleDetails(id: string): CameraModelDetails | undefined {
	const model = samples.find((sample) => sample.id === id);
	if (!model) return;
	return {
		...model, make_is_active: true, resolution_x: String(model.resolution_x), resolution_y: String(model.resolution_y),
		sensor_size: '1/2.8″', focal_length_min_mm: '2.8', focal_length_max_mm: '2.8',
		fov_horizontal_min_deg: '100', fov_horizontal_max_deg: '100',
		fov_vertical_min_deg: '55', fov_vertical_max_deg: '55',
		ir_range_max_m: id === '2' ? '30' : undefined
	};
}
