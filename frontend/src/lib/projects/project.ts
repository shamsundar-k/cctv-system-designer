import { DEFAULT_PROJECT_MAP_STYLE, isProjectMapStyle, type ProjectMapStyle } from './project-map-style.ts';

export const MAX_PROJECT_NAME = 100;
export const MAX_PROJECT_DESCRIPTION = 500;
export const MAX_MAP_LATITUDE = 85.051129;
export const PROJECT_MAP_ZOOM = 16;

export type ProjectCenter = { longitude: number; latitude: number };
export type ProjectSummary = { id: string; name: string; description: string };
export type DashboardProject = ProjectSummary & { createdAt: string };
export type Project = ProjectSummary & ProjectCenter & { mapStyle: ProjectMapStyle; zoom: number; thresholds: [number,number,number,number] };

export function parseProjectCenter(longitude: string, latitude: string): ProjectCenter | null {
	if (!longitude.trim() || !latitude.trim()) return null;

	const lng = Number(longitude);
	const lat = Number(latitude);
	if (!Number.isFinite(lng) || Math.abs(lng) > 180) return null;
	if (!Number.isFinite(lat) || Math.abs(lat) > MAX_MAP_LATITUDE) return null;

	return { longitude: lng, latitude: lat };
}

export function readProjectForm(data: FormData) {
	const read = (key: string) => {
		const value = data.get(key);
		return typeof value === 'string' ? value.trim() : '';
	};

	const values = {
		name: read('name'),
		description: read('description'),
		longitude: read('longitude'),
		latitude: read('latitude'),
		mapStyle: read('mapStyle'),
		zoom: data.has('zoom') ? read('zoom') : '16',
		thresholds: ['Identify','Recognize','Observe','Detect'].map((key,i) => data.has(key) ? read(key) : ['250','125','62.5','25'][i])
	};
	const errors: Partial<Record<keyof typeof values, string>> = {};

	const zoom = Number(values.zoom);
	const thresholds = values.thresholds.map(Number) as Project['thresholds'];
	if (!values.zoom || !(zoom >= 0 && zoom <= 22)) errors.zoom = 'Use a zoom from 0 to 22.';
	if (!thresholds.every((n,i) => n > 0 && n <= 9999999.999 && Math.round(n*1000)/1000 === n && (!i || n < thresholds[i-1]))) {
		errors.thresholds = 'Use positive, increasing thresholds with at most three decimal places.';
	}
	if (!values.name || values.name.length > MAX_PROJECT_NAME) {
		errors.name = 'Enter a project name of 1 to 100 characters.';
	}
	if (values.description.length > MAX_PROJECT_DESCRIPTION) {
		errors.description = 'Use 500 characters or fewer.';
	}
	const mapStyle = isProjectMapStyle(values.mapStyle) ? values.mapStyle : null;
	if (data.has('mapStyle') && !mapStyle) {
		errors.mapStyle = 'Choose a map style from the list.';
	}

	const center = parseProjectCenter(values.longitude, values.latitude);
	if (!center) {
		if (!parseProjectCenter(values.longitude, '0')) {
			errors.longitude = 'Enter a longitude between −180 and 180.';
		}
		if (!parseProjectCenter('0', values.latitude)) {
			errors.latitude = 'Enter a latitude between −85.051129 and 85.051129.';
		}
	}

	return { zoom, thresholds, values, errors, center, mapStyle: mapStyle ?? DEFAULT_PROJECT_MAP_STYLE };
}

export type ProjectFormErrors = ReturnType<typeof readProjectForm>['errors'];
export type ProjectFormValues = ReturnType<typeof readProjectForm>['values'];

export function projectFormValues(project: Omit<Project, 'id'>): ProjectFormValues {
	const { name, description, longitude, latitude, mapStyle } = project;
	return { zoom: String(project.zoom), thresholds: project.thresholds.map(String), name, description, longitude: String(longitude), latitude: String(latitude), mapStyle };
}
