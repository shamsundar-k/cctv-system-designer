import { isCameraModelId, type ModelFields } from './fields';

export type CameraModelSummary = {
	id: string;
	make_id: string;
	make_name: string;
	model: string;
	resolution_mp: string;
	resolution_x: number;
	resolution_y: number;
	is_active: boolean;
	has_photo: boolean;
};

export type CameraModelDetails = ModelFields & {
	id: string;
	make_name: string;
	is_active: boolean;
	make_is_active: boolean;
	has_photo: boolean;
};

export function catalogFilters(params: Pick<URLSearchParams, "get">, manage = false) {
	const make = params.get('make') ?? '';
	const status = params.get('status');
	return {
		q: (params.get('q') ?? '').trim().slice(0, 200),
		make: isCameraModelId(make) ? make : '',
		status: manage && (status === 'active' || status === 'inactive') ? status : ''
	};
}

export function catalogQuery(params: Pick<URLSearchParams, "get">, manage = false) {
	const query = new URLSearchParams();
	for (const [key, value] of Object.entries(catalogFilters(params, manage))) {
		if (value) query.set(key, value);
	}
	return query;
}

export function catalogHref(path: string, query: URLSearchParams) {
	const search = query.toString();
	return search ? `${path}?${search}` : path;
}

export function formatMeasurement(value: string | undefined | null, unit: string) {
	return value == null || value === '' ? 'Not specified' : `${Number(value)} ${unit}`;
}

export function catalogAction(action: string, query: URLSearchParams) {
	return query.size ? `?/${action}&${query}` : `?/${action}`;
}
