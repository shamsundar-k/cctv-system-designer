import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateGroundFootprint } from './camera-fov.ts';
import { groundGridStep, hasValidInputs, projectFov, sampleSettings } from './geometry.ts';
import { anglesAtFocalLength, hasUsableLens, sampleLens } from './lens.ts';

const example = { heightM: 4, bearingDeg: 0, tiltDownDeg: 30, hFovDeg: 60, vFovDeg: 40, previewLimitM: 100 };

function nearEqual(actual: number, expected: number, tolerance = 1e-9) {
	assert.ok(Math.abs(actual - expected) < tolerance, `Expected ${actual} to be within ${tolerance} of ${expected}`);
}

test('returns four image corners in order as local Cartesian offsets', () => {
	const footprint = calculateGroundFootprint(example);
	assert.equal(footprint.status, 'ok');
	assert.deepEqual(footprint.vertices.map(({ corner }) => corner), ['topLeft', 'topRight', 'bottomRight', 'bottomLeft']);
	const expected = [[-12.50, 22.69], [12.50, 22.69], [2.83, 3.36], [-2.83, 3.36]];
	for (const [index, { eastM, northM }] of footprint.vertices.entries()) {
		nearEqual(eastM, expected[index][0], 0.005);
		nearEqual(northM, expected[index][1], 0.005);
	}
});

test('rotates bearings clockwise and doubles the offsets with double the height', () => {
	const baseline = calculateGroundFootprint(example);
	const rotated = calculateGroundFootprint({ ...example, bearingDeg: 450 });
	const higher = calculateGroundFootprint({ ...example, heightM: 8 });
	assert.equal(baseline.status, 'ok');
	assert.equal(rotated.status, 'ok');
	assert.equal(higher.status, 'ok');
	for (const [index, { corner, eastM, northM }] of baseline.vertices.entries()) {
		assert.equal(rotated.vertices[index].corner, corner);
		nearEqual(rotated.vertices[index].eastM, northM);
		nearEqual(rotated.vertices[index].northM, -eastM);
		nearEqual(higher.vertices[index].eastM, 2 * eastM);
		nearEqual(higher.vertices[index].northM, 2 * northM);
	}
});

test('centres the straight-down footprint at the camera origin', () => {
	const footprint = calculateGroundFootprint({ ...example, tiltDownDeg: 90 });
	assert.equal(footprint.status, 'ok');
	for (const vertex of footprint.vertices) {
		nearEqual(Math.abs(vertex.eastM), 2.31, 0.005);
		nearEqual(Math.abs(vertex.northM), 1.46, 0.005);
	}
	nearEqual(footprint.vertices.reduce((sum, vertex) => sum + vertex.eastM, 0), 0);
	nearEqual(footprint.vertices.reduce((sum, vertex) => sum + vertex.northM, 0), 0);
});

test('suppresses the entire footprint at, above or very close to the horizon', () => {
	for (const tiltDownDeg of [0, 19, 20, 20 + 1e-10]) {
		assert.deepEqual(calculateGroundFootprint({ ...example, tiltDownDeg }), { status: 'horizon', corner: 'topLeft' });
	}
});

test('checks horizontal distance to each corner against the radial preview limit', () => {
	// Each Cartesian component fits inside a 2.5 m square offset, but the corner exceeds the radius.
	assert.deepEqual(calculateGroundFootprint({ ...example, tiltDownDeg: 90, previewLimitM: 2.5 }), {
		status: 'beyond-preview-limit', corner: 'topLeft'
	});
	assert.equal(calculateGroundFootprint({ ...example, tiltDownDeg: 90, previewLimitM: 3 }).status, 'ok');
});

test('reports invalid camera settings without vertices', () => {
	for (const override of [
		{ heightM: 0 }, { heightM: Infinity }, { bearingDeg: NaN }, { tiltDownDeg: -1 }, { tiltDownDeg: 91 },
		{ hFovDeg: 0 }, { hFovDeg: 180 }, { vFovDeg: -1 }, { vFovDeg: 180 }, { previewLimitM: 0 }
	]) {
		assert.deepEqual(calculateGroundFootprint({ ...example, ...override }), { status: 'invalid-input' });
	}
});

test('keeps the side-view distances for a valid footprint', () => {
	const preview = projectFov({ ...sampleSettings, height: 5, tilt: 45, verticalFov: 30, direction: 0 });
	assert.ok(preview);
	const { near, aim, far, profile } = preview;
	assert.ok(near !== null && aim !== null && far !== null);
	nearEqual(near, 5 / Math.sqrt(3));
	nearEqual(aim, 5);
	nearEqual(far, 5 * Math.sqrt(3));
	assert.ok(profile.groundSegment);
	nearEqual(profile.groundSegment[0].x, near);
	nearEqual(profile.groundSegment[1].x, far);
});

test('keeps the plot bounds fixed through lens zoom even when rays extend behind the camera', () => {
	const settings = { ...sampleSettings, tilt: 88, horizontalFov: 32 };
	const wide = projectFov({ ...settings, verticalFov: 150 });
	const narrow = projectFov({ ...settings, verticalFov: 18 });
	assert.equal(wide?.footprint.status, 'ok');
	assert.equal(narrow?.footprint.status, 'ok');
	assert.deepEqual(wide.plan.bounds, narrow.plan.bounds);
	assert.deepEqual(wide.profile.bounds, narrow.profile.bounds);
	assert.notDeepEqual(wide.plan.region, narrow.plan.region);
	assert.ok(wide.profile.groundSegment && wide.profile.groundSegment[0].x >= wide.profile.bounds.left);
});

test('selects the 3D grid spacing from the preview limit', () => {
	assert.equal(groundGridStep(0.1), 0.01);
	assert.equal(groundGridStep(sampleSettings.previewLimit), 5);
	assert.equal(groundGridStep(100), 10);
	assert.equal(groundGridStep(250), 50);
});

test('keeps the camera marker and clears the coverage in both views after a failed projection', () => {
	const baseline = projectFov(sampleSettings);
	assert.ok(baseline);
	assert.equal(baseline.plan.region.length, 4);
	assert.ok(baseline.profile.groundSegment);
	for (const override of [{ tilt: 0 }, { previewLimit: 1 }]) {
		const preview = projectFov({ ...sampleSettings, ...override });
		assert.ok(preview);
		assert.deepEqual(preview.plan.region, []);
		assert.deepEqual(preview.plan.camera, { x: 0, y: 0 });
		assert.equal(preview.profile.groundSegment, undefined);
		assert.ok(preview.profile.region.length > 0);
	}
});

test('rejects blank, non-finite and out-of-range inputs', () => {
	assert.ok(hasValidInputs(sampleSettings));
	assert.ok(!hasValidInputs({ ...sampleSettings, height: undefined }));
	assert.ok(!hasValidInputs({ ...sampleSettings, horizontalFov: 180 }));
	assert.ok(!hasValidInputs({ ...sampleSettings, verticalFov: Infinity }));
	assert.ok(!hasValidInputs({ ...sampleSettings, tilt: NaN }));
	assert.ok(!hasValidInputs({ ...sampleSettings, tilt: -1 }));
});

test('linearly interpolates both FOV angles from wide at minimum focal length to narrow at maximum', () => {
	const lens = { ...sampleLens, minFocal: 4, maxFocal: 12, maxHorizontal: 100, minHorizontal: 20, maxVertical: 60, minVertical: 12 };
	assert.deepEqual(anglesAtFocalLength(lens, 4), { horizontalFov: 100, verticalFov: 60 });
	assert.deepEqual(anglesAtFocalLength(lens, 6), { horizontalFov: 80, verticalFov: 48 });
	assert.deepEqual(anglesAtFocalLength(lens, 8), { horizontalFov: 60, verticalFov: 36 });
	assert.deepEqual(anglesAtFocalLength(lens, 12), { horizontalFov: 20, verticalFov: 12 });
	assert.deepEqual(anglesAtFocalLength(lens, 20), anglesAtFocalLength(lens, 12));
});

test('keeps the wide angles for a fixed lens and rejects unusable catalog specifications', () => {
	const fixed = { ...sampleLens, maxFocal: sampleLens.minFocal };
	assert.ok(hasUsableLens(fixed));
	assert.deepEqual(anglesAtFocalLength(fixed, fixed.minFocal), { horizontalFov: 100, verticalFov: 55 });
	assert.ok(!hasUsableLens({ ...sampleLens, minFocal: 0 }));
	assert.ok(!hasUsableLens({ ...sampleLens, maxVertical: 180 }));
	assert.ok(!hasUsableLens({ ...sampleLens, maxHorizontal: 20 }));
});
