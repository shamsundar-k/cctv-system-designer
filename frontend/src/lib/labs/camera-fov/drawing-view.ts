import { Box3, Vector3, type OrthographicCamera } from 'three';
import type { Coverage } from './geometry.ts';

// Show a short continuation of the upper ray, stopping at level ground.
export function targetExtensionFactor(model: Coverage) {
	if (model.target.heightM <= 0) return 0;
	return model.topGroundDistance === null ? 0.15
		: Math.max(0, Math.min(0.15, (model.topGroundDistance - model.far) / model.far));
}

// Plan is north-up. Elevation looks across the bearing, with the target to the right.
export function fitDrawing(camera: OrthographicCamera, view: 'top' | 'side', model: Coverage,
	width: number, height: number) {
	if (!width || !height) return;
	const { optics, target, footprint, far, near } = model;
	const angle = optics.bearingDeg * Math.PI / 180;
	const forward = new Vector3(Math.sin(angle), Math.cos(angle), 0);
	const right = new Vector3(forward.y, -forward.x, 0);
	const up = new Vector3(0, 0, 1);
	const plan = view === 'top';
	const points = plan ? [
		...footprint.vertices.map(p => new Vector3(p.eastM, p.northM, 0)),
		...[-1, 1].map(sign => forward.clone().multiplyScalar(far).addScaledVector(right, sign * target.widthM / 2))
	] : [new Vector3(near, optics.heightM), new Vector3(far, target.heightM)];
	const extension = targetExtensionFactor(model);
	if (!plan && extension > 0) {
		points.push(new Vector3(far * (1 + extension), target.heightM + extension * (target.heightM - optics.heightM)));
	}
	const bounds = new Box3().setFromPoints([new Vector3(), ...points]);
	const size = bounds.getSize(new Vector3());
	const centre = bounds.getCenter(new Vector3());
	const focus = plan ? centre : forward.multiplyScalar(centre.x).addScaledVector(up, centre.y);
	const scale = Math.max(size.x / Math.max(width * 0.6, width - 180),
		size.y / Math.max(height * 0.55, height - 150), 0.001);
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
