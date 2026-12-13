import assert from 'node:assert/strict';
import { test } from 'node:test';
import { measurePath, measureSegment } from './measurements.ts';
import type { Coordinates } from './mock-project.ts';

test('measures coincident points as zero and preserves centimetre-scale distances', () => {
	const start: Coordinates = [77.598, 12.979];
	const near: Coordinates = [77.5980001, 12.979];
	const distance = measureSegment(start, near);
	assert.equal(measureSegment(start, start), 0);
	assert.ok(distance > 0.01 && distance < 0.012);
});

test('measures each consecutive segment of a path in order', () => {
	const start: Coordinates = [77.598, 12.979];
	const corner: Coordinates = [77.599, 12.979];
	const end: Coordinates = [77.599, 12.98];
	const [first, second] = measurePath([start, corner, end]);
	assert.ok(first > 108 && first < 109);
	assert.ok(second > 111 && second < 112);
	assert.ok(first + second > measureSegment(start, end));
});
