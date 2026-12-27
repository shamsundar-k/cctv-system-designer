import assert from 'node:assert/strict';
import { test } from 'node:test';
import { projectFov } from '../camera-fov/geometry.ts';
import { calculateGroundFootprint } from '../camera-fov/camera-fov.ts';
import { anglesAtFocalLength } from '../cameras/optics.ts';
import { calculateCameraCoverage, mapGroundPolygon } from './camera-coverage.ts';
import { cameraCoverageFeatures } from './camera-map.ts';
import { createCameraDraft, type ProjectCameraModel } from './project-design.ts';
import { MAX_MAP_LATITUDE } from './project.ts';

const model: ProjectCameraModel = {
	id: '25', label: 'Generic zoom', active: true, resolutionWidth: 2560, resolutionHeight: 1440,
	minFocal: 2.8, maxFocal: 12, minHorizontal: 30, maxHorizontal: 60, minVertical: 17, maxVertical: 40
};

function camera() { return createCameraDraft([], model, [77.59, 12.97])!; }

function closeTo(actual: number, expected: number, tolerance = 1e-8) {
	assert.ok(Math.abs(actual - expected) < tolerance, `${actual} differs from ${expected}`);
}

test('target coverage agrees with the simulator and produces a closed geographic polygon', () => {
	const placement = camera();
	const angles = anglesAtFocalLength(model, placement.focalLength)!;
	const simulator = projectFov({ ...angles, height: placement.mountHeight, direction: placement.bearing,
		targetDistance: placement.targetDistance, targetHeight: 0 })!;
	const result = calculateCameraCoverage(placement, model);
	assert.equal(result.status, 'ok');
	if (result.status !== 'ok') return;
	closeTo(result.ground.near, simulator.near);
	closeTo(result.ground.far, simulator.far);
	closeTo(result.ground.farWidth, simulator.farWidth);
	assert.equal(result.geometry.coordinates[0].length, 5);
	assert.deepEqual(result.geometry.coordinates[0][0], result.geometry.coordinates[0].at(-1));
	assert.ok(result.ground.near > 0); // Near blind area is left unfilled.
});

test('direct tilt intersects the ground at the true near and far edges, clipped by planning distance', () => {
	const placement = { ...camera(), aimMode: 'tilt' as const, tiltDown: 30, targetHeight: null, targetDistance: 100 };
	const result = calculateCameraCoverage(placement, model);
	assert.equal(result.status, 'ok');
	if (result.status !== 'ok') return;
	const exact = calculateGroundFootprint(result.ground.optics);
	assert.equal(exact.status, 'ok');
	if (exact.status !== 'ok') return;
	for (const [index, point] of exact.vertices.entries()) {
		closeTo(result.ground.vertices[index].eastM, point.eastM);
		closeTo(result.ground.vertices[index].northM, point.northM);
	}
	const clipped = calculateCameraCoverage({ ...placement, targetDistance: 10 }, model);
	assert.equal(clipped.status, 'ok');
	if (clipped.status === 'ok') closeTo(clipped.ground.far, 10);
});

test('horizon-crossing coverage is bounded while upward or short-range cameras can see no ground', () => {
	const placement = { ...camera(), aimMode: 'tilt' as const, tiltDown: 0, targetHeight: null, targetDistance: 30 };
	const horizon = calculateCameraCoverage(placement, model);
	assert.equal(horizon.status, 'ok');
	if (horizon.status === 'ok') closeTo(horizon.ground.far, 30);
	assert.equal(calculateCameraCoverage({ ...placement, tiltDown: -90 }, model).status, 'no-ground');
	assert.equal(calculateCameraCoverage({ ...placement, targetDistance: 1 }, model).status, 'no-ground');
	assert.equal(calculateCameraCoverage({ ...camera(), targetDistance: 0.001 }, model).status, 'invalid-aim');
	assert.equal(calculateCameraCoverage(camera(), undefined).status, 'invalid-optics');
});

test('a straight-down camera has symmetric ground coverage and uniform width', () => {
	const placement = { ...camera(), aimMode: 'tilt' as const, tiltDown: 90, targetHeight: null };
	const result = calculateCameraCoverage(placement, model);
	assert.equal(result.status, 'ok');
	if (result.status !== 'ok') return;
	closeTo(result.ground.near, -result.ground.far);
	closeTo(result.ground.nearWidth, result.ground.farWidth);
});

test('bearing rotates the footprint clockwise and varifocal zoom changes its width', () => {
	const placement = camera();
	const original = calculateCameraCoverage(placement, model);
	const rotated = calculateCameraCoverage({ ...placement, bearing: 90 }, model);
	const zoomed = calculateCameraCoverage({ ...placement, focalLength: 12 }, model);
	assert.equal(original.status, 'ok');
	assert.equal(rotated.status, 'ok');
	assert.equal(zoomed.status, 'ok');
	if (original.status !== 'ok' || rotated.status !== 'ok' || zoomed.status !== 'ok') return;
	for (const [index, point] of original.ground.vertices.entries()) {
		closeTo(rotated.ground.vertices[index].eastM, point.northM);
		closeTo(rotated.ground.vertices[index].northM, -point.eastM);
	}
	assert.ok(zoomed.ground.farWidth < original.ground.farWidth);
	closeTo(zoomed.ground.far, original.ground.far);
});

test('geographic polygons stay continuous at the antimeridian and clip to the map latitude bounds', () => {
	const result = calculateCameraCoverage({ ...camera(), position: [179.99995, 12.97], bearing: 90 }, model);
	assert.equal(result.status, 'ok');
	if (result.status !== 'ok') return;
	const longitudes = result.geometry.coordinates[0].map(point => point[0]);
	assert.ok(Math.max(...longitudes) > 180);
	assert.ok(Math.max(...longitudes) - Math.min(...longitudes) < 0.01);
	const rectangle = [{ eastM: -20, northM: 20 }, { eastM: 20, northM: 20 }, { eastM: 20, northM: -20 }, { eastM: -20, northM: -20 }];
	const clipped = mapGroundPolygon([0, MAX_MAP_LATITUDE], rectangle);
	assert.ok(clipped);
	assert.ok(clipped.coordinates[0].every(point => point[1] <= MAX_MAP_LATITUDE));
	assert.equal(mapGroundPolygon([0, 0], [{ eastM: 30_000_000, northM: 0 }, ...rectangle]), null);
});

test('global FOV and individual visibility filter polygons without modifying camera configurations', () => {
	const first = camera();
	const second = createCameraDraft([first], model, [77.6, 12.98])!;
	const coverages = new Map([[first.id, calculateCameraCoverage(first, model)], [second.id, calculateCameraCoverage(second, model)]]);
	assert.equal(cameraCoverageFeatures(coverages, first.id, false, new Set()).features.length, 0);
	assert.equal(cameraCoverageFeatures(coverages, first.id, true, new Set()).features.length, 2);
	const visible = cameraCoverageFeatures(coverages, first.id, true, new Set([second.id]));
	assert.deepEqual(visible.features.map(feature => [feature.id, feature.properties?.selected]), [[first.id, true]]);
	assert.equal(cameraCoverageFeatures(new Map([['invalid', { status: 'no-ground' }]]), null, true, new Set()).features.length, 0);
});
