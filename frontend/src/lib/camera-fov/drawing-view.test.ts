import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OrthographicCamera, Vector3 } from 'three';
import { projectFov, sampleSettings } from './geometry.ts';
import { fitDrawing } from './drawing-view.ts';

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
