import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateGroundFootprint } from './camera-fov.ts';
import { framingCoverage, groundGridStep, hasValidInputs, nearBlindArea, projectFov, sameFraming, sampleSettings } from './geometry.ts';
import { anglesAtFocalLength, hasUsableLens, type Lens } from '#lib/cameras/optics.ts';
import { sampleLens } from './sample-lens.ts';

const example = { heightM: 4, bearingDeg: 0, tiltDownDeg: 30, hFovDeg: 60, vFovDeg: 40 };

test('the near blind area joins the mount line to the exact near edge at different bearings', () => {
	for (const direction of [0, 90, 237]) {
		const model = projectFov({ ...sampleSettings, direction });
		assert.ok(model);
		const corners = nearBlindArea(model);
		assert.ok(corners);
		assert.deepEqual(corners.slice(2), model.footprint.vertices.slice(2));
		const bearing = direction * Math.PI / 180;
		for (const point of corners.slice(0, 2)) {
			assert.ok(Math.abs(point.eastM * Math.sin(bearing) + point.northM * Math.cos(bearing)) < 1e-8);
		}
	}
	const steep = projectFov({ ...sampleSettings, targetDistance: 5 });
	assert.ok(steep && steep.near < 0);
	assert.equal(nearBlindArea(steep), null);
});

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

test('reports invalid camera settings without vertices', () => {
	for (const override of [
		{ heightM: 0 }, { heightM: Infinity }, { bearingDeg: NaN }, { tiltDownDeg: -1 }, { tiltDownDeg: 91 },
		{ hFovDeg: 0 }, { hFovDeg: 180 }, { vFovDeg: -1 }, { vFovDeg: 180 }
	]) {
		assert.deepEqual(calculateGroundFootprint({ ...example, ...override }), { status: 'invalid-input' });
	}
});

test('targets the far midpoint and derives distinct near and optical axis hits', () => {
	const result = projectFov({ ...sampleSettings, height: 5, targetDistance: 5, verticalFov: 30, direction: 0 });
	assert.ok(result);
	nearEqual(result.optics.tiltDownDeg, 60);
	nearEqual(result.aim, 5 / Math.sqrt(3));
	nearEqual(result.near, 5 / Math.tan(75 * Math.PI / 180));
	const [tl, tr, br, bl] = result.footprint.vertices;
	nearEqual(tl.northM, 5);
	nearEqual(tr.northM, 5);
	nearEqual(br.northM, result.near);
	nearEqual(bl.northM, result.near);
	nearEqual(result.farWidth, tr.eastM - tl.eastM);
	nearEqual(result.nearWidth, br.eastM - bl.eastM);
	const vertices = result.footprint.vertices;
	const twiceArea = vertices.reduce((sum, p, i) => {
		const q = vertices[(i + 1) % 4];
		return sum + p.eastM * q.northM - p.northM * q.eastM;
	}, 0);
	nearEqual(result.area, Math.abs(twiceArea) / 2);
});

test('zoom changes tilt and width while keeping the far edge fixed', () => {
	const wide = projectFov(sampleSettings);
	assert.ok(wide);
	for (const focal of [6, 12]) {
		const angles = anglesAtFocalLength(sampleLens, focal);
		assert.ok(angles);
		const result = projectFov({ ...sampleSettings, ...angles, direction: 90 });
		assert.ok(result);
		assert.ok(result.optics.tiltDownDeg < wide.optics.tiltDownDeg);
		assert.ok(result.farWidth < wide.farWidth);
		const [a, b] = result.footprint.vertices;
		nearEqual((a.eastM + b.eastM) / 2, sampleSettings.targetDistance);
		nearEqual((a.northM + b.northM) / 2, 0);
	}
});

test('rejects unreachable targets and permits the straight-down boundary', () => {
	const settings = { ...sampleSettings, verticalFov: 90, targetDistance: 4 };
	assert.equal(projectFov({ ...settings, targetDistance: 3.99 }), null);
	const result = projectFov(settings);
	assert.ok(result);
	nearEqual(result.optics.tiltDownDeg, 90);
	nearEqual(result.aim, 0);
	nearEqual(result.near, -4);
});

test('starts facing north and preserves framing through bearing changes', () => {
	const north = framingCoverage(sampleSettings)!;
	assert.equal(north.optics.bearingDeg, 0);
	assert.equal(sameFraming(undefined, north), false);
	for (const direction of [1, 45, 90, 180, 270, 359.9, 360]) {
		const rotated = framingCoverage({ ...sampleSettings, direction })!;
		assert.ok(sameFraming(north, rotated));
	}
	assert.equal(sameFraming(north, framingCoverage({ ...sampleSettings, targetDistance: 50 })!), false);
});

test('wide framing covers the sample zoom range including close targets', () => {
	for (const targetDistance of [1, 30, 150]) {
		const settings = { ...sampleSettings, targetDistance };
		const frame = framingCoverage(settings);
		assert.ok(frame);
		const step = groundGridStep(frame.reach);
		for (const focal of [2.8, 4, 6, 8, 12]) {
			const model = projectFov({ ...settings, ...anglesAtFocalLength(sampleLens, focal) });
			if (model) assert.ok(model.reach <= step * 10);
		}
	}
});

test('auto grid contains the full footprint at the maximum target distance at any bearing', () => {
	const baseline = projectFov({ ...sampleSettings, targetDistance: 150 });
	assert.ok(baseline);
	assert.ok(baseline.reach > 150);
	assert.ok(groundGridStep(baseline.reach) * 10 >= baseline.reach);
	for (let direction = 0; direction <= 360; direction++) {
		const rotated = projectFov({ ...sampleSettings, targetDistance: 150, direction });
		assert.ok(rotated);
		nearEqual(rotated.reach, baseline.reach);
		nearEqual(rotated.area, baseline.area, 1e-6);
	}
});

test('rejects blank, non-finite and out-of-range inputs', () => {
	assert.ok(hasValidInputs(sampleSettings));
	assert.ok(!hasValidInputs({ ...sampleSettings, height: undefined }));
	assert.ok(!hasValidInputs({ ...sampleSettings, horizontalFov: 180 }));
	assert.ok(!hasValidInputs({ ...sampleSettings, verticalFov: Infinity }));
	assert.ok(!hasValidInputs({ ...sampleSettings, targetDistance: undefined }));
	for (const targetDistance of [0, -1, 150.01, NaN, Infinity]) {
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
