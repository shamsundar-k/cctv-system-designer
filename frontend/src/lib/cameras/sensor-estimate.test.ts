import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hasValidSensorDimensions, interpolateSensorDimensions } from './optics.ts';
import { estimateModelSensor } from './sensor-estimate.ts';

const zoom = {
	focal_length_min_mm: '2.8',
	focal_length_max_mm: '12',
	fov_horizontal_min_deg: '32',
	fov_horizontal_max_deg: '100',
	fov_vertical_min_deg: '18',
	fov_vertical_max_deg: '55'
};

test('estimates both zoom endpoints from the model form values', () => {
	const estimate = estimateModelSensor(zoom);
	assert.ok(estimate);
	assert.deepEqual(estimate.map((value) => value.toFixed(2)), ['6.67', '2.92', '6.88', '3.80']);
});

test('estimates one pair for a fixed lens with matching angles', () => {
	const fixed = {
		...zoom,
		focal_length_max_mm: '2.8',
		fov_horizontal_min_deg: '100',
		fov_vertical_min_deg: '55'
	};
	assert.equal(estimateModelSensor(fixed)?.length, 2);
	assert.equal(estimateModelSensor({ ...fixed, fov_vertical_min_deg: '54' }), null);
});

test('shows one estimate at the midpoint of the focal-length range', () => {
	const dimensions = interpolateSensorDimensions([6.15432, 3.8344, 6.13983, 4.55654], 0.5);
	assert.deepEqual(dimensions.map((value) => value.toFixed(4)), ['6.1471', '4.1955']);
	assert.deepEqual(interpolateSensorDimensions([6, 4], 0.5), [6, 4]);
});

test('withholds an estimate for partial or invalid optics', () => {
	assert.equal(estimateModelSensor({ ...zoom, fov_vertical_max_deg: '' }), null);
	assert.equal(estimateModelSensor({ ...zoom, focal_length_max_mm: '2.8001' }), null);
	assert.equal(estimateModelSensor({ ...zoom, fov_horizontal_max_deg: '180' }), null);
});

test('validates the count and values of stored sensor dimensions', () => {
	assert.equal(hasValidSensorDimensions([6, 4], 2), true);
	assert.equal(hasValidSensorDimensions([6, 4, 7, 5], 4), true);
	assert.equal(hasValidSensorDimensions([6, 4], 4), false);
	assert.equal(hasValidSensorDimensions([6, null], 2), false);
	assert.equal(hasValidSensorDimensions([0, 4], 2), false);
	assert.equal(hasValidSensorDimensions([Infinity, 4], 2), false);
});
