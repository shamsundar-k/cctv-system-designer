import type { Polygon } from 'geojson';
import type { CameraFovInput, FovCorner } from '../camera-fov/camera-fov.ts';
import { anglesAtFocalLength } from '../cameras/optics.ts';
import { MAX_MAP_LATITUDE } from './project.ts';
import { cameraTiltDown, type Coordinates, type ProjectCamera, type ProjectCameraModel } from './project-design.ts';

type GroundPoint = { eastM: number; northM: number };
type GroundCorner = GroundPoint & { corner: FovCorner };
export type CameraGroundCoverage = {
	optics: CameraFovInput;
	groundVisible: true;
	near: number;
	far: number;
	nearWidth: number;
	farWidth: number;
	vertices: [GroundCorner, GroundCorner, GroundCorner, GroundCorner];
};
export type CameraCoverage =
	| { status: 'ok'; ground: CameraGroundCoverage; geometry: Polygon }
	| { status: 'invalid-optics' | 'invalid-aim' | 'no-ground' | 'outside-map' };

const radians = Math.PI / 180;
const earthRadiusMetres = 6_371_008.8;

// Cross sections of a camera's flat-ground footprint are perpendicular to its bearing.
// Clip the forward and rear ground intersections at the configured planning distance.
function groundCoverage(optics: CameraFovInput, planningDistance: number): CameraGroundCoverage | null {
	const { heightM, bearingDeg, tiltDownDeg, hFovDeg, vFovDeg } = optics;
	const bottomAngle = (tiltDownDeg + vFovDeg / 2) * radians;
	const topAngle = (tiltDownDeg - vFovDeg / 2) * radians;
	if (bottomAngle <= 0) return null;
	const near = Math.max(-planningDistance, heightM / Math.tan(bottomAngle));
	const far = topAngle > 0 ? Math.min(planningDistance, heightM / Math.tan(topAngle)) : planningDistance;
	if (!Number.isFinite(near) || !Number.isFinite(far) || near >= far) return null;
	const tilt = tiltDownDeg * radians;
	const widthAt = (distance: number) => 2 * Math.tan(hFovDeg * radians / 2) *
		(distance * Math.cos(tilt) + heightM * Math.sin(tilt));
	const nearWidth = widthAt(near);
	const farWidth = widthAt(far);
	if (nearWidth <= 0 || farWidth <= 0 || !Number.isFinite(nearWidth) || !Number.isFinite(farWidth)) return null;
	const bearing = bearingDeg * radians;
	const east = Math.sin(bearing);
	const north = Math.cos(bearing);
	const point = (corner: FovCorner, distance: number, across: number): GroundCorner => ({
		corner, eastM: east * distance + north * across, northM: north * distance - east * across
	});
	return {
		optics, groundVisible: true, near, far, nearWidth, farWidth,
		vertices: [point('topLeft', far, -farWidth / 2), point('topRight', far, farWidth / 2),
			point('bottomRight', near, nearWidth / 2), point('bottomLeft', near, -nearWidth / 2)]
	};
}

// Convert a local east/north offset to a geographic position on a spherical Earth.
// Longitudes remain continuous around the camera so a footprint across the antimeridian
// does not turn into a polygon extending across the entire map.
function geographicPoint(origin: Coordinates, point: GroundPoint): Coordinates | null {
	const distance = Math.hypot(point.eastM, point.northM) / earthRadiusMetres;
	if (!Number.isFinite(distance) || distance >= Math.PI) return null;
	const bearing = Math.atan2(point.eastM, point.northM);
	const latitude = origin[1] * radians;
	const sinLatitude = Math.sin(latitude) * Math.cos(distance) + Math.cos(latitude) * Math.sin(distance) * Math.cos(bearing);
	const nextLatitude = Math.asin(Math.max(-1, Math.min(1, sinLatitude)));
	const deltaLongitude = Math.atan2(Math.sin(bearing) * Math.sin(distance) * Math.cos(latitude),
		Math.cos(distance) - Math.sin(latitude) * Math.sin(nextLatitude));
	return [origin[0] + deltaLongitude / radians, nextLatitude / radians];
}

function clipLatitude(points: Coordinates[], boundary: number, keep: (latitude: number) => boolean) {
	const clipped: Coordinates[] = [];
	for (let index = 0; index < points.length; index++) {
		const start = points[(index + points.length - 1) % points.length];
		const end = points[index];
		if (keep(start[1]) !== keep(end[1])) {
			const fraction = (boundary - start[1]) / (end[1] - start[1]);
			clipped.push([start[0] + (end[0] - start[0]) * fraction, boundary]);
		}
		if (keep(end[1])) clipped.push(end);
	}
	return clipped;
}

export function mapGroundPolygon(origin: Coordinates, vertices: GroundPoint[]): Polygon | null {
	if (!Number.isFinite(origin[0]) || !Number.isFinite(origin[1]) || Math.abs(origin[0]) > 180 || Math.abs(origin[1]) > MAX_MAP_LATITUDE) return null;
	const points = vertices.map(point => geographicPoint(origin, point));
	if (!points.every((point): point is Coordinates => point !== null)) return null;
	if (Math.max(...points.map(point => point[0])) - Math.min(...points.map(point => point[0])) > 180) return null;
	const clipped = clipLatitude(clipLatitude(points, MAX_MAP_LATITUDE, lat => lat <= MAX_MAP_LATITUDE),
		-MAX_MAP_LATITUDE, lat => lat >= -MAX_MAP_LATITUDE);
	const ring = clipped.filter((point, index) => {
		const previous = clipped[(index + clipped.length - 1) % clipped.length];
		return point[0] !== previous[0] || point[1] !== previous[1];
	});
	if (ring.length < 3) return null;
	const area = ring.reduce((sum, [lng, lat], index) => {
		const next = ring[(index + 1) % ring.length];
		return sum + (lng - origin[0]) * (next[1] - origin[1]) - (next[0] - origin[0]) * (lat - origin[1]);
	}, 0);
	if (area === 0 || !Number.isFinite(area)) return null;
	if (area < 0) ring.reverse();
	return { type: 'Polygon', coordinates: [[...ring, [...ring[0]]]] };
}

export function calculateCameraCoverage(camera: ProjectCamera, model: ProjectCameraModel | undefined): CameraCoverage {
	const angles = model?.id === camera.cameraModelId ? anglesAtFocalLength(model, camera.focalLength) : null;
	if (!angles) return { status: 'invalid-optics' };
	const tilt = cameraTiltDown(camera, angles.verticalFov);
	if (tilt === null || !Number.isFinite(tilt) || tilt < -90 || tilt > 90 ||
		!Number.isFinite(camera.mountHeight) || camera.mountHeight <= 0 ||
		!Number.isFinite(camera.bearing) || !Number.isFinite(camera.targetDistance) || camera.targetDistance <= 0) {
		return { status: 'invalid-aim' };
	}
	const ground = groundCoverage({ heightM: camera.mountHeight, bearingDeg: camera.bearing, tiltDownDeg: tilt,
		hFovDeg: angles.horizontalFov, vFovDeg: angles.verticalFov }, camera.targetDistance);
	if (!ground) return { status: 'no-ground' };
	const geometry = mapGroundPolygon(camera.position, ground.vertices);
	return geometry ? { status: 'ok', ground, geometry } : { status: 'outside-map' };
}
