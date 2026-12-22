import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { cameraRays } from './camera-fov.ts';
import { createCameraModel } from './camera-model.ts';

test('pole stays vertical at the origin while the camera turns around its pivot', () => {
	const device = createCameraModel();
	const head = device.group.getObjectByName('Camera housing')!;
	const pole = device.group.getObjectByName('Mounting pole')!;
	const pivot = device.group.getObjectByName('Pole pivot')!;
	const origin = new Vector3(0, 0, 4);
	for (const [bearingDeg, tiltDownDeg] of [[25, 35], [90, 5], [180, 90], [315, 70]]) {
		const rays = cameraRays({ bearingDeg, tiltDownDeg, heightM: 4, hFovDeg: 60, vFovDeg: 40 });
		const lens = device.place(origin, rays, 1.2);
		assert.ok(pole.localToWorld(new Vector3(0, -0.5, 0)).length() < 1e-9);
		assert.ok(pole.localToWorld(new Vector3(0, 0.5, 0)).distanceTo(origin) < 1e-9);
		assert.ok(pivot.getWorldPosition(new Vector3()).distanceTo(origin) < 1e-9);
		assert.ok(head.getWorldPosition(new Vector3()).equals(lens));
		assert.ok(lens.dot(new Vector3(-rays.right.y, rays.right.x, 0)) > 0);
		assert.ok(new Vector3(0, 0, -1).applyQuaternion(head.quaternion).distanceTo(rays.forward) < 1e-9);
		assert.ok(new Vector3(0, 1, 0).applyQuaternion(head.quaternion).distanceTo(rays.up) < 1e-9);
	}
});
