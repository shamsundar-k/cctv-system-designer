import { Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { cameraRays, type CameraFovInput } from './camera-fov.ts';
import { groundGridStep, type Coverage } from './geometry.ts';

export const cameraViewLayer = 1;

export function imageAspect({ hFovDeg, vFovDeg }: CameraFovInput) {
	const halfAngle = Math.PI / 360;
	return Math.tan(hFovDeg * halfAngle) / Math.tan(vFovDeg * halfAngle);
}

export function configureCameraView(camera: PerspectiveCamera, optics: CameraFovInput, extent: number) {
	const { right, up, forward } = cameraRays(optics);
	camera.position.set(0, 0, optics.heightM);
	camera.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(right, up, forward.negate()));
	camera.fov = optics.vFovDeg;
	camera.aspect = imageAspect(optics);
	camera.near = 0.001;
	camera.far = Math.max(1000, extent * 2 + optics.heightM);
	camera.updateProjectionMatrix();
	camera.updateMatrixWorld();
}

export function cameraDistanceMarks(model: Coverage, imageHeight: number) {
	const margin = 12;
	const minGap = 23;
	if (!model.groundVisible || imageHeight < 2 * margin) return [];
	const first = Math.max(0, model.near);
	const span = model.far - first;
	if (span <= 0) return [];
	const step = groundGridStep(span * 2);
	if (!Number.isFinite(step) || step <= 0) return [];
	const camera = new PerspectiveCamera();
	configureCameraView(camera, model.optics, model.reach);
	const bearing = model.optics.bearingDeg * Math.PI / 180;
	const marks: { distance: number; top: number }[] = [];
	let lastY = Infinity;
	const start = Math.max(1, Math.ceil(first / step));
	const end = Math.floor(model.far / step);
	for (let index = start; index <= end && index - start < 12; index++) {
		const distance = index * step;
		const point = new Vector3(Math.sin(bearing) * distance, Math.cos(bearing) * distance, 0).project(camera);
		const top = (1 - point.y) / 2;
		const y = top * imageHeight;
		if (y < margin || y > imageHeight - margin || lastY - y < minGap) continue;
		marks.push({ distance, top });
		lastY = y;
	}
	return marks;
}
