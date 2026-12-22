import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { cameraDistanceMarks, configureCameraView } from './camera-view.ts';
import { createPersonModel } from './reference-people.ts';
import { projectFov, sampleSettings, minimumTarget } from './geometry.ts';

test('upright people lean outward only in the downward-looking off-axis projection', () => {
	const model = projectFov(sampleSettings);
	assert.ok(model);
	const camera = new PerspectiveCamera();
	configureCameraView(camera, model.optics, model.reach);
	const people = createPersonModel();
	for (const east of [-6, 0, 6]) {
		const person = people.place(east, 8);
		const feet = person.localToWorld(new Vector3());
		const head = person.localToWorld(new Vector3(0, 0, 1.7));
		assert.equal(head.x, feet.x);
		assert.equal(head.y, feet.y);
		const lean = head.project(camera).x - feet.project(camera).x;
		assert.equal(Math.sign(lean), Math.sign(east));
	}
	people.dispose();
});

test('installed camera maps ground corners to image corners at different bearings and tilts', () => {
	const camera = new PerspectiveCamera();
	const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
	for (const direction of [0, 90, 237]) {
		for (const targetDistance of [30, minimumTarget(4, 55)]) {
			const model = projectFov({ ...sampleSettings, direction, targetDistance });
			assert.ok(model);
			configureCameraView(camera, model.optics, model.reach);
			model.footprint.vertices.forEach(({ eastM, northM }, index) => {
				const p = new Vector3(eastM, northM, 0).project(camera);
				assert.ok(Math.abs(p.x - corners[index][0]) < 1e-8);
				assert.ok(Math.abs(p.y - corners[index][1]) < 1e-8);
				assert.ok(Math.abs(p.z) < 1);
			});
		}
	}
});

test('a person on the right edge straddles the image boundary and zoom changes framing', () => {
	const camera = new PerspectiveCamera();
	const model = projectFov(sampleSettings);
	assert.ok(model);
	configureCameraView(camera, model.optics, model.reach);
	const edge = (model.nearWidth + model.farWidth) / 4;
	const distance = (model.near + model.far) / 2;
	const project = (offset: number) => new Vector3(edge + offset, distance, 0).project(camera).x;
	assert.ok(project(-0.1) < 1 && project(0.1) > 1);
	configureCameraView(camera, { ...model.optics, hFovDeg: 60 }, model.reach);
	assert.ok(project(-0.1) > 1);
});

test('ground markers align with the installed camera and stay separated on smaller previews', () => {
	const model = projectFov({ ...sampleSettings, direction: 90 });
	assert.ok(model);
	const camera = new PerspectiveCamera();
	configureCameraView(camera, model.optics, model.reach);
	for (const height of [100, 300]) {
		const marks = cameraDistanceMarks(model, height);
		assert.ok(marks.length > 0);
		for (const [index, mark] of marks.entries()) {
			assert.ok(mark.distance >= model.near && mark.distance <= model.far);
			const point = new Vector3(mark.distance, 0, 0).project(camera);
			assert.ok(Math.abs(point.y - (1 - 2 * mark.top)) < 1e-9);
			assert.ok(mark.top * height >= 12 && mark.top * height <= height - 12);
			if (index) assert.ok((marks[index - 1].top - mark.top) * height >= 23);
		}
	}
	assert.deepEqual(cameraDistanceMarks(model, 20), []);
});

test('the target height maps to the top centre while ground coverage stops at the planning limit', () => {
	const camera = new PerspectiveCamera();
	for (const targetHeight of [0, 1.7, 4, 8]) {
		const model = projectFov({ ...sampleSettings, targetHeight, direction: 55 });
		assert.ok(model);
		configureCameraView(camera, model.optics, model.reach);
		const { eastM, northM, heightM } = model.target;
		const projected = new Vector3(eastM, northM, heightM).project(camera);
		assert.ok(Math.abs(projected.x) < 1e-9);
		assert.ok(Math.abs(projected.y - 1) < 1e-9);
		assert.equal(model.far, sampleSettings.targetDistance);
		if (targetHeight < sampleSettings.height) {
			assert.equal(model.topGroundDistance, sampleSettings.height * model.far / (sampleSettings.height - targetHeight));
		} else assert.equal(model.topGroundDistance, null);
	}
	const sky = projectFov({ ...sampleSettings, targetHeight: 20, targetDistance: 1 });
	assert.ok(sky && !sky.groundVisible);
	assert.deepEqual(cameraDistanceMarks(sky, 300), []);
});
