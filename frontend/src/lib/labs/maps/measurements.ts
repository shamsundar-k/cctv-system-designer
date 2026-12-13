import type { Coordinates } from './mock-project';

export type MeasurementMode = 'distance' | 'path';
export type Measurement = { id: number; mode: MeasurementMode; points: Coordinates[]; name?: string; folderId?: string };

const earthRadiusMetres = 6_371_008.8;
const radiansPerDegree = Math.PI / 180;

export function measureSegment(start: Coordinates, end: Coordinates) {
	const startLatitude = start[1] * radiansPerDegree;
	const endLatitude = end[1] * radiansPerDegree;
	const deltaLatitude = (end[1] - start[1]) * radiansPerDegree;
	const deltaLongitude = (end[0] - start[0]) * radiansPerDegree;
	const haversine = Math.sin(deltaLatitude / 2) ** 2 +
		Math.cos(startLatitude) * Math.cos(endLatitude) * Math.sin(deltaLongitude / 2) ** 2;
	return 2 * earthRadiusMetres * Math.asin(Math.min(1, Math.sqrt(haversine)));
}

export function measurePath(points: Coordinates[]) {
	return points.slice(1).map((end, index) => measureSegment(points[index], end));
}

const metres = new Intl.NumberFormat('en', { maximumFractionDigits: 1 });
const kilometres = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });

export function formatDistance(distance: number) {
	return distance >= 1000 ? `${kilometres.format(distance / 1000)} km` : `${metres.format(distance)} m`;
}
