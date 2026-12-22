import { Matrix4, type PerspectiveCamera } from 'three';
import { cameraRays, type CameraFovInput } from './camera-fov.ts';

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
