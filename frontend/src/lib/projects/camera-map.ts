import type { FeatureCollection, Point, Polygon } from 'geojson';
import type { CameraCoverage } from './camera-coverage.ts';
import type { CameraDoriCoverage } from './camera-dori.ts';
import type { ProjectCamera } from './project-design.ts';

export function cameraMapFeatures(cameras: ProjectCamera[], selectedId: string | null): FeatureCollection<Point> {
	return {
		type: 'FeatureCollection',
		features: cameras.map(camera => ({
			type: 'Feature', id: camera.id,
			properties: { id: camera.id, selected: camera.id === selectedId },
			geometry: { type: 'Point', coordinates: camera.position }
		}))
	};
}

export function cameraCoverageFeatures(coverages: ReadonlyMap<string, CameraCoverage>, selectedId: string | null,
	showFov: boolean, hiddenCameraIds: ReadonlySet<string>): FeatureCollection<Polygon> {
	return {
		type: 'FeatureCollection',
		features: showFov ? [...coverages].flatMap(([id, coverage]) => {
			if (hiddenCameraIds.has(id) || coverage.status !== 'ok') return [];
			return [{ type: 'Feature', id, properties: { id, selected: id === selectedId }, geometry: coverage.geometry }];
		}) : []
	};
}

export function cameraDoriFeatures(coverages: ReadonlyMap<string, CameraDoriCoverage>, selectedId: string | null,
	showDori: boolean, hiddenCameraIds: ReadonlySet<string>): FeatureCollection<Polygon> {
	return {
		type: 'FeatureCollection',
		features: showDori ? [...coverages].flatMap(([id, coverage]) => {
			if (hiddenCameraIds.has(id) || coverage.status !== 'ok') return [];
			return coverage.bands.map(({ zone, geometry }) => ({
				type: 'Feature', id: `${id}:${zone.level.name}`,
				properties: { cameraId: id, level: zone.level.name, selected: id === selectedId }, geometry
			}));
		}) : []
	};
}
