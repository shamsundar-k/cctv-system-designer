import { Box3, Vector3, type OrthographicCamera } from 'three';
import { cameraRays } from './camera-fov.ts';
import type { Coverage } from './geometry.ts';

export function targetExtensionFactor(model: Coverage) {
	return (model.topRayEndDistance - model.far) / model.far;
}

export function frustumGeometry(model: Coverage) {
	const rays = cameraRays(model.optics);
	const origin = new Vector3(0, 0, model.optics.heightM);
	const target = new Vector3(model.target.eastM, model.target.northM, model.target.heightM);
	const targetGround = new Vector3(model.target.eastM, model.target.northM, 0);
	const targetVector = target.clone().sub(origin);
	const targetDepth = targetVector.dot(rays.forward);
	const corners = model.footprint.vertices.map(({ eastM, northM }) => new Vector3(eastM, northM, 0));
	const targetLeft = target.clone().addScaledVector(rays.right, -model.target.widthM / 2);
	const targetRight = target.clone().addScaledVector(rays.right, model.target.widthM / 2);
	const bottom = model.groundVisible ? corners.slice(2) : rays.corners.slice(2).map(({ direction }) =>
		origin.clone().addScaledVector(direction, targetDepth / direction.dot(rays.forward)));
	const extension = targetExtensionFactor(model);
	const extensionEnd = extension > 0 ? target.clone().addScaledVector(targetVector, extension) : null;
	if (extensionEnd) extensionEnd.z = model.topRayHitsGround ? 0 : Math.max(0, extensionEnd.z);
	return { rays, origin, target, targetGround, targetDepth, corners, targetLeft, targetRight, bottom, extensionEnd };
}

export function frustumBoundsPoints(model: Coverage) {
	const { origin, targetGround, corners, targetLeft, targetRight, bottom, extensionEnd } = frustumGeometry(model);
	return [new Vector3(), origin, targetGround, targetLeft, targetRight, ...bottom,
		...(model.groundVisible ? corners : []), ...(extensionEnd ? [extensionEnd] : [])];
}

// Plan is north-up. Elevation looks across the bearing, with the target to the right.
export function fitDrawing(camera: OrthographicCamera, view: 'top' | 'side', model: Coverage,
	width: number, height: number) {
	if (!width || !height) return;
	const { optics, target } = model;
	const angle = optics.bearingDeg * Math.PI / 180;
	const forward = new Vector3(Math.sin(angle), Math.cos(angle), 0);
	const right = new Vector3(forward.y, -forward.x, 0);
	const up = new Vector3(0, 0, 1);
	const plan = view === 'top';
	const points = frustumBoundsPoints(model);
	const bounds = new Box3().setFromPoints(points.map(point => plan
		? new Vector3(point.x, point.y, 0) : new Vector3(point.dot(forward), point.z)));
	const size = bounds.getSize(new Vector3());
	const centre = bounds.getCenter(new Vector3());
	const focus = plan ? centre : forward.multiplyScalar(centre.x).addScaledVector(up, centre.y);
	const scale = Math.max(size.x / Math.max(width * 0.6, width - 180),
		size.y / Math.max(height * 0.55, height - 150), 0.001);
	// Leave room below the elevation for the three ground-distance dimensions.
	if (!plan) focus.addScaledVector(up, -30 * scale);
	const depth = Math.max(100, model.reach, optics.heightM, target.heightM) * 3;
	camera.position.copy(focus).addScaledVector(plan ? up : right, depth);
	camera.up.copy(plan ? new Vector3(0, 1, 0) : up);
	camera.lookAt(focus);
	camera.left = -width * scale / 2;
	camera.right = -camera.left;
	camera.top = height * scale / 2;
	camera.bottom = -camera.top;
	camera.far = depth * 2;
	camera.updateProjectionMatrix();
	camera.updateMatrixWorld();
}
