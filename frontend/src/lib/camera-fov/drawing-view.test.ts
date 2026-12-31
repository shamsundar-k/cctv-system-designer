import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OrthographicCamera, Vector3 } from 'three';
import { projectFov, sampleSettings } from './geometry.ts';
import { fitDrawing, frustumBoundsPoints, frustumGeometry, targetExtensionFactor } from './drawing-view.ts';

test('top view keeps north up and footprint corners in frame at varied bearings', () => {
	for (const direction of [0, 45, 90, 225, 359]) {
		const model = projectFov({ ...sampleSettings, direction });
		assert.ok(model);
		const camera = new OrthographicCamera();
		fitDrawing(camera, 'top', model, 350, 480);
		const north = new Vector3(0, 1, 0).project(camera).sub(new Vector3().project(camera));
		assert.ok(north.y > 0 && Math.abs(north.x) < 1e-9);
		for (const p of model.footprint.vertices) {
			const projected = new Vector3(p.eastM, p.northM, 0).project(camera);
			assert.ok(projected.toArray().every(v => Math.abs(v) < 1));
		}
	}
});

test('side view stays aligned to bearing and uses the same scale for height and distance', () => {
	for (const direction of [0, 90, 137, 270]) {
		const model = projectFov({ ...sampleSettings, direction, targetHeight: 8 });
		assert.ok(model);
		const camera = new OrthographicCamera();
		fitDrawing(camera, 'side', model, 1000, 400);
		const origin = new Vector3().project(camera);
		const { eastM, northM, heightM } = model.target;
		const delta = new Vector3(eastM, northM, heightM).project(camera).sub(origin);
		assert.ok(delta.x > 0 && delta.y > 0);
		assert.ok(Math.abs(delta.x * 1000 / model.far - delta.y * 400 / heightM) < 1e-8);
	}
});

test('extends the top ray to level ground within 250 m and uses a short continuation beyond it', () => {
	for (const [targetHeight, end, solid] of [
		[0, 100, true], [4, 166.66666666666666, true], [6, 250, true],
		[6.01, 115, false], [10, 115, false], [12, 115, false]
	] as const) {
		const model = projectFov({ ...sampleSettings, height: 10, targetDistance: 100, targetHeight, direction: 45 });
		assert.ok(model);
		assert.equal(model.topRayHitsGround, solid);
		assert.ok(Math.abs(model.topRayEndDistance - end) < 1e-9);
		assert.ok(model.reach >= model.topRayEndDistance);
		const extension = targetExtensionFactor(model);
		const z = targetHeight + extension * (targetHeight - model.optics.heightM);
		if (solid) assert.ok(Math.abs(z) < 1e-9);
		const point = new Vector3(model.target.eastM * (1 + extension), model.target.northM * (1 + extension), z);
		for (const view of ['side', 'top'] as const) {
			const camera = new OrthographicCamera();
			fitDrawing(camera, view, model, 350, 480);
			assert.ok(point.clone().project(camera).toArray().every(value => Math.abs(value) < 1));
		}
	}
});

test('fit includes the rendered lower rays when aiming high above the ground', () => {
	for (const direction of [0, 90, 137, 270]) {
		const model = projectFov({ ...sampleSettings, direction, targetHeight: 100 });
		assert.ok(model && !model.groundVisible);
		const { bottom } = frustumGeometry(model);
		const bearing = direction * Math.PI / 180;
		const forward = new Vector3(Math.sin(bearing), Math.cos(bearing), 0);
		assert.ok(bottom.every(point => point.dot(forward) > model.topRayEndDistance));
		for (const view of ['top', 'side'] as const) {
			for (const [width, height] of [[350, 300], [1024, 500]]) {
				const camera = new OrthographicCamera();
				fitDrawing(camera, view, model, width, height);
				for (const point of frustumBoundsPoints(model)) {
					assert.ok(point.clone().project(camera).toArray().every(value => Math.abs(value) < 1));
				}
			}
		}
	}
});
