import type { Polygon } from 'geojson';
import { doriZones, hasDoriBand, type DoriZone } from '../camera-fov/dori.ts';
import { mapGroundPolygon, type CameraCoverage, type CameraGroundCoverage } from './camera-coverage.ts';
import { validProjectDoriThresholds, type ProjectCamera, type ProjectCameraModel } from './project-design.ts';

export type CameraDoriBand = { zone: DoriZone; geometry: Polygon };
export type CameraDoriCoverage =
	| { status: 'ok'; zones: DoriZone[]; bands: CameraDoriBand[] }
	| { status: 'no-coverage' | 'invalid-resolution' | 'invalid-thresholds' };

function bandPolygon(camera: ProjectCamera, ground: CameraGroundCoverage, zone: DoriZone): Polygon | null {
	const [farLeft, farRight, nearRight, nearLeft] = ground.vertices;
	const interpolate = (start: typeof nearLeft, end: typeof farLeft, fraction: number) => ({
		eastM: start.eastM + (end.eastM - start.eastM) * fraction,
		northM: start.northM + (end.northM - start.northM) * fraction
	});
	return mapGroundPolygon(camera.position, [
		interpolate(nearLeft, farLeft, zone.end), interpolate(nearRight, farRight, zone.end),
		interpolate(nearRight, farRight, zone.start), interpolate(nearLeft, farLeft, zone.start)
	]);
}

export function calculateCameraDori(camera: ProjectCamera, model: ProjectCameraModel | undefined,
	coverage: CameraCoverage | undefined): CameraDoriCoverage {
	if (coverage?.status !== 'ok') return { status: 'no-coverage' };
	const width = model?.id === camera.cameraModelId ? model.resolutionWidth : null;
	if (width === null || !Number.isSafeInteger(width) || width <= 0) return { status: 'invalid-resolution' };
	if (!validProjectDoriThresholds(camera.doriThresholds)) return { status: 'invalid-thresholds' };
	const zones = doriZones(coverage.ground, width, camera.doriThresholds);
	const bands = zones.flatMap(zone => {
		if (!hasDoriBand(zone)) return [];
		const geometry = bandPolygon(camera, coverage.ground, zone);
		return geometry ? [{ zone, geometry }] : [];
	});
	return { status: 'ok', zones, bands };
}
