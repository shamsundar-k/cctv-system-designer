import assert from 'node:assert/strict';
import { test } from 'node:test';
import { doriLevels, doriZones, groundPixelDensity, validThresholds } from './dori.ts';
import { minimumTarget, projectFov, sampleSettings } from './geometry.ts';

const thresholds = doriLevels.map(level => level.pixelsPerMetre);

test('DORI reach follows the horizontal recording width and is clipped to the footprint', () => {
	const wide = projectFov(sampleSettings);
	assert.ok(wide);
	const zones = doriZones(wide, 1920, thresholds);
	for (const zone of zones) {
		if (zone.end > 0 && zone.end < 1) {
			const sceneWidth: number = wide.nearWidth + zone.end * (wide.farWidth - wide.nearWidth);
			assert.ok(Math.abs(1920 / sceneWidth - zone.threshold) < 1e-9);
		}
	}
	assert.equal(zones.at(-1)?.distance, wide.far);
	assert.equal(zones[1].start, zones[0].end);
	assert.equal(doriZones(wide, 10, thresholds).every(zone => zone.distance === null), true);
	assert.ok(doriZones(wide, 3840, thresholds)[0].end > zones[0].end);
});

test('a straight-down camera has uniform density across the ground footprint', () => {
	const straightDown = projectFov({ ...sampleSettings,
		targetDistance: minimumTarget(sampleSettings.height, sampleSettings.verticalFov) });
	assert.ok(straightDown);
	const zones = doriZones(straightDown, 1920, thresholds);
	assert.equal(zones.filter(zone => zone.start !== zone.end).length, 1);
	assert.ok(zones.every(zone => zone.end === 0 || zone.end === 1));
});

test('DORI thresholds must be positive and strictly ordered', () => {
	assert.equal(validThresholds(thresholds), true);
	assert.equal(validThresholds([250, 125, 125, 25]), false);
	assert.equal(validThresholds([250, 125, 62.5, 0]), false);
	assert.equal(validThresholds([250, undefined, 62.5, 25]), false);
});

test('local density divides the recording width by the ground cross-section', () => {
	const model = projectFov({ ...sampleSettings, direction: 90 });
	assert.ok(model);
	const along = (model.near + model.far) / 2;
	const sceneWidth = (model.nearWidth + model.farWidth) / 2;
	const expected = 1920 / sceneWidth;
	for (const across of [0, sceneWidth / 2, -sceneWidth / 2]) {
		const density = groundPixelDensity(model, 1920, along, across);
		assert.ok(density !== null && Math.abs(density - expected) < 1e-9);
	}
	assert.equal(groundPixelDensity(model, 1920, along, sceneWidth / 2 + 0.1), null);
	assert.equal(groundPixelDensity(model, 1920, model.far + 0.1, 0), null);
	assert.equal(groundPixelDensity(model, null, along, 0), null);
});
