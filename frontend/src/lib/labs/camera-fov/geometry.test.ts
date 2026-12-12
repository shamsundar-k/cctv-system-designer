import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateGroundFootprint } from './camera-fov.ts';
import { groundGridStep, hasValidInputs, projectFov, sampleSettings } from './geometry.ts';
import { anglesAtFocalLength, hasUsableLens, type Lens } from '#lib/cameras/optics.ts';
import { sampleLens } from './sample-lens.ts';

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

test('derives the tilt from the ground target and keeps the near and far coverage distances', () => {
	const preview = projectFov({ ...sampleSettings, height: 5, targetDistance: 5, verticalFov: 30, direction: 0 });
	assert.ok(preview);
	const { near, aim, far, plan, profile, optics } = preview;
	assert.ok(near !== null && far !== null);
	nearEqual(optics.tiltDownDeg, 45);
	nearEqual(near, 5 / Math.sqrt(3));
	assert.equal(aim, 5);
	nearEqual(far, 5 * Math.sqrt(3));
	assert.deepEqual(plan.aimEnd, { x: 0, y: 5 });
	assert.deepEqual(profile.aimEnd, { x: 5, y: 0 });
	assert.ok(profile.groundSegment);
	nearEqual(profile.groundSegment[0].x, near);
	nearEqual(profile.groundSegment[1].x, far);
});

test('updates tilt with height and distance and supports a target directly under the mount', () => {
	const farther = projectFov({ ...sampleSettings, height: 5, targetDistance: 10, direction: 90 });
	const taller = projectFov({ ...sampleSettings, height: 10, targetDistance: 10 });
	const straightDown = projectFov({ ...sampleSettings, targetDistance: 0 });
	assert.ok(farther && taller && straightDown);
	nearEqual(farther.optics.tiltDownDeg, 26.565051177, 1e-8);
	nearEqual(farther.plan.aimEnd.x, 10);
	nearEqual(farther.plan.aimEnd.y, 0);
	nearEqual(taller.optics.tiltDownDeg, 45);
	assert.equal(straightDown.optics.tiltDownDeg, 90);
	assert.equal(straightDown.footprint.status, 'ok');
	assert.deepEqual(straightDown.profile.aimEnd, { x: 0, y: 0 });
});

test('keeps the plot bounds fixed through lens zoom even when rays extend behind the camera', () => {
	const settings = { ...sampleSettings, targetDistance: 0.14, horizontalFov: 32 };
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
	for (const override of [{ targetDistance: 50 }, { previewLimit: 1 }]) {
		const preview = projectFov({ ...sampleSettings, ...override });
		assert.ok(preview);
		assert.deepEqual(preview.plan.region, []);
		assert.deepEqual(preview.plan.camera, { x: 0, y: 0 });
		assert.equal(preview.profile.groundSegment, undefined);
		assert.ok(preview.profile.region.length > 0);
	}
});

test('keeps the target distance when the plotted optical axis is clipped by the preview limit', () => {
	const preview = projectFov({ ...sampleSettings, height: 4, targetDistance: 50, direction: 0 });
	assert.ok(preview);
	assert.equal(preview.footprint.status, 'horizon');
	assert.equal(preview.aim, 50);
	assert.deepEqual(preview.plan.aimEnd, { x: 0, y: 35 });
	assert.equal(preview.profile.aimEnd.x, 35);
	nearEqual(preview.profile.aimEnd.y, 1.2);
});

test('rejects blank, non-finite and out-of-range inputs', () => {
	assert.ok(hasValidInputs(sampleSettings));
	assert.ok(!hasValidInputs({ ...sampleSettings, height: undefined }));
	assert.ok(!hasValidInputs({ ...sampleSettings, horizontalFov: 180 }));
	assert.ok(!hasValidInputs({ ...sampleSettings, verticalFov: Infinity }));
	assert.ok(!hasValidInputs({ ...sampleSettings, targetDistance: undefined }));
	for (const targetDistance of [-1, NaN, Infinity]) {
		assert.ok(!hasValidInputs({ ...sampleSettings, targetDistance }));
		assert.equal(projectFov({ ...sampleSettings, targetDistance }), null);
	}
});

test('matches the guideline reference values for both FOV axes', () => {
	const lens = {
		...sampleLens, maxHorizontal: 95.4, minHorizontal: 28.7, maxVertical: 68.8, minVertical: 21.5
	};
	assert.deepEqual(anglesAtFocalLength(lens, 2.8), { horizontalFov: 95.4, verticalFov: 68.8 });
	assert.deepEqual(anglesAtFocalLength(lens, 12), { horizontalFov: 28.7, verticalFov: 21.5 });
	for (const [focalMm, horizontalDeg, verticalDeg] of [
		[4, 75.124440, 52.308915],
		[5, 63.190144, 43.672804],
		[6, 54.264840, 37.603823],
		[8, 42.026882, 29.701635],
		[10, 34.148587, 24.812405]
	]) {
		const angles = anglesAtFocalLength(lens, focalMm);
		assert.ok(angles);
		nearEqual(angles.horizontalFov, horizontalDeg, 1e-5);
		nearEqual(angles.verticalFov, verticalDeg, 1e-5);
	}
});

test('keeps zoom angles within the calibrated endpoints and non-increasing', () => {
	let previous = anglesAtFocalLength(sampleLens, sampleLens.minFocal);
	assert.ok(previous);
	for (let step = 1; step < 100; step++) {
		const focalMm = sampleLens.minFocal + (sampleLens.maxFocal - sampleLens.minFocal) * step / 100;
		const angles = anglesAtFocalLength(sampleLens, focalMm);
		assert.ok(angles);
		assert.ok(angles.horizontalFov <= previous.horizontalFov && angles.horizontalFov >= sampleLens.minHorizontal);
		assert.ok(angles.verticalFov <= previous.verticalFov && angles.verticalFov >= sampleLens.minVertical);
		previous = angles;
	}
	assert.deepEqual(anglesAtFocalLength({
		...sampleLens, minHorizontal: sampleLens.maxHorizontal, minVertical: sampleLens.maxVertical
	}, 6), { horizontalFov: 100, verticalFov: 55 });
});

test('uses fixed angles when a lens has one focal length and consistent specifications', () => {
	const fixed = {
		...sampleLens, maxFocal: sampleLens.minFocal, minHorizontal: 100 + 1e-9, minVertical: 55
	};
	assert.ok(hasUsableLens(fixed));
	assert.deepEqual(anglesAtFocalLength(fixed, fixed.minFocal), { horizontalFov: 100, verticalFov: 55 });
	const singleAnglePerAxis = { ...fixed, minHorizontal: null, maxVertical: null };
	assert.deepEqual(anglesAtFocalLength(singleAnglePerAxis, fixed.minFocal), { horizontalFov: 100, verticalFov: 55 });
	assert.equal(anglesAtFocalLength(fixed, 3), null);
	assert.equal(anglesAtFocalLength({ ...singleAnglePerAxis, minVertical: null }, fixed.minFocal), null);
	assert.equal(anglesAtFocalLength({ ...fixed, minVertical: 54 }, fixed.minFocal), null);
});

test('rejects missing or invalid calibration and out-of-range focal lengths', () => {
	for (const override of [
		{ minFocal: 0 }, { minFocal: 13 }, { maxFocal: Infinity }, { maxVertical: 180 },
		{ minHorizontal: 0 }, { maxHorizontal: 20 }, { minVertical: NaN },
		{ minHorizontal: null }, { maxVertical: null }
	]) {
		const lens = { ...sampleLens, ...override };
		assert.equal(hasUsableLens(lens), false);
		assert.equal(anglesAtFocalLength(lens, 6), null);
	}
	for (const focalMm of [2.799, 12.001, NaN, Infinity]) {
		assert.equal(anglesAtFocalLength(sampleLens, focalMm), null);
	}
});

test('uses the Matrix datasheet angles across the zoom range even with legacy sensor data', () => {
	const lens = {
		...sampleLens,
		minFocal: 2.8, maxFocal: 12,
		minHorizontal: 32, maxHorizontal: 106,
		minVertical: 23, maxVertical: 73,
		sensor: { source: 'entered', dimensions: [5.184, 3.888] }
	};
	assert.ok(hasUsableLens(lens));
	assert.deepEqual(anglesAtFocalLength(lens, 2.8), { horizontalFov: 106, verticalFov: 73 });
	assert.deepEqual(anglesAtFocalLength(lens, 12), { horizontalFov: 32, verticalFov: 23 });

	const midpoint = anglesAtFocalLength(lens, 7.4);
	assert.ok(midpoint);
	nearEqual(midpoint.horizontalFov, 51.612994, 1e-6);
	nearEqual(midpoint.verticalFov, 33.918585, 1e-6);
});
