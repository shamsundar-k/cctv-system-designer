import assert from 'node:assert/strict';
import { test } from 'node:test';
import { doriLevels, doriZones, validThresholds } from '../camera-fov/dori.ts';
import { calculateCameraCoverage } from './camera-coverage.ts';
import { calculateCameraDori, type CameraDoriBand } from './camera-dori.ts';
import { cameraCoverageFeatures, cameraDoriFeatures } from './camera-map.ts';
import { createCameraDraft, DEFAULT_DORI_THRESHOLDS, updateCameraDoriThresholds, validProjectDoriThresholds,
	type ProjectCameraModel } from './project-design.ts';

const model: ProjectCameraModel = {
	id: '25', label: 'Generic zoom', active: true, resolutionWidth: 1920, resolutionHeight: 1080,
	minFocal: 2.8, maxFocal: 12, minHorizontal: 30, maxHorizontal: 60, minVertical: 17, maxVertical: 40
};
function camera() { return createCameraDraft([], model, [77.59, 12.97])!; }

test('DORI polygons use normalized resolution, shared reach calculations and contiguous non-overlapping bands', () => {
	const placement = camera();
	const footprint = calculateCameraCoverage(placement, model);
	assert.equal(footprint.status, 'ok');
	if (footprint.status !== 'ok') return;
	const dori = calculateCameraDori(placement, model, footprint);
	assert.equal(dori.status, 'ok');
	if (dori.status !== 'ok') return;
	assert.deepEqual(dori.zones, doriZones(footprint.ground, model.resolutionWidth!, placement.doriThresholds));
	assert.deepEqual(dori.bands.map(band => band.zone.level.name), doriLevels.map(level => level.name));
	assert.equal(dori.zones.at(-1)?.distance, footprint.ground.far);
	for (const [index, band] of dori.bands.entries()) {
		const ring = band.geometry.coordinates[0];
		assert.equal(ring.length, 5);
		assert.deepEqual(ring[0], ring.at(-1));
		if (index > 0) {
			const previous: CameraDoriBand = dori.bands[index - 1];
			assert.equal(band.zone.start, previous.zone.end);
			const shared = ring.slice(0, -1).filter(point => previous.geometry.coordinates[0].some(other => point[0] === other[0] && point[1] === other[1]));
			assert.equal(shared.length, 2);
		}
	}
});

test('DORI reach changes when resolution or a valid threshold changes while FOV is unchanged', () => {
	const placement = camera();
	const footprint = calculateCameraCoverage(placement, model);
	const standard = calculateCameraDori(placement, model, footprint);
	const narrower = calculateCameraDori(placement, { ...model, resolutionWidth: 1280 }, footprint);
	const edited = updateCameraDoriThresholds(placement, [500, 125, 62.5, 25]);
	assert.ok(edited);
	assert.deepEqual(placement.doriThresholds, [...DEFAULT_DORI_THRESHOLDS]);
	assert.deepEqual(calculateCameraCoverage(edited, model), footprint);
	const adjusted = calculateCameraDori(edited, model, footprint);
	assert.equal(standard.status, 'ok');
	assert.equal(narrower.status, 'ok');
	assert.equal(adjusted.status, 'ok');
	if (standard.status !== 'ok' || narrower.status !== 'ok' || adjusted.status !== 'ok') return;
	assert.ok((narrower.zones[0].distance ?? 0) < (standard.zones[0].distance ?? 0));
	assert.ok((adjusted.zones[0].distance ?? 0) < (standard.zones[0].distance ?? 0));
});

test('invalid thresholds, missing resolution and no ground footprint cannot produce DORI bands', () => {
	const placement = camera();
	const footprint = calculateCameraCoverage(placement, model);
	assert.equal(calculateCameraDori(placement, { ...model, resolutionWidth: null }, footprint).status, 'invalid-resolution');
	assert.equal(calculateCameraDori(placement, model, { status: 'no-ground' }).status, 'no-coverage');
	for (const invalid of [[250, 125, 125, 25], [250, 125, 62.5, 0], [250, 125, 62.50001, 25], [10000000, 125, 62.5, 25]]) {
		assert.equal(validProjectDoriThresholds(invalid), false);
		assert.equal(updateCameraDoriThresholds(placement, invalid), null);
	}
	const sparse = Array<number>(4);
	assert.equal(validThresholds(sparse), false);
	assert.equal(validProjectDoriThresholds([...DEFAULT_DORI_THRESHOLDS]), true);
	assert.equal(calculateCameraDori({ ...placement, doriThresholds: [250, 125, 100, 100] }, model, footprint).status, 'invalid-thresholds');
});

test('a straight-down camera has one visible density band and no empty or degenerate band polygons', () => {
	const placement = { ...camera(), aimMode: 'tilt' as const, tiltDown: 90, targetHeight: null };
	const dori = calculateCameraDori(placement, model, calculateCameraCoverage(placement, model));
	assert.equal(dori.status, 'ok');
	if (dori.status !== 'ok') return;
	assert.equal(dori.bands.length, 1);
	assert.equal(dori.bands[0].zone.start, 0);
	assert.equal(dori.bands[0].zone.end, 1);
});

test('FOV and DORI global switches are independent and the camera coverage switch applies to both', () => {
	const first = camera();
	const second = createCameraDraft([first], model, [77.6, 12.98])!;
	const coverages = new Map([first, second].map(placement => [placement.id, calculateCameraCoverage(placement, model)]));
	const dori = new Map([first, second].map(placement => [placement.id, calculateCameraDori(placement, model, coverages.get(placement.id))]));
	for (const showFov of [false, true]) {
		for (const showDori of [false, true]) {
			assert.equal(cameraCoverageFeatures(coverages, first.id, showFov, new Set()).features.length, showFov ? 2 : 0);
			assert.equal(cameraDoriFeatures(dori, first.id, showDori, new Set()).features.length, showDori ? 8 : 0);
		}
	}
	const hidden = new Set([first.id]);
	assert.equal(cameraCoverageFeatures(coverages, first.id, true, hidden).features.length, 1);
	const zones = cameraDoriFeatures(dori, second.id, true, hidden);
	assert.equal(zones.features.length, 4);
	assert.ok(zones.features.every(feature => feature.properties?.cameraId === second.id && feature.properties?.selected));
});
