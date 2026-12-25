import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fitCameraImage, readWindowState, windowBounds } from './camera-window.ts';

test('changing lens proportions fits the image inside a fixed docked frame', () => {
	const box = windowBounds('docked', 320, 900, 600);
	const original = { width: 320, height: 205 };
	for (const ratio of [0.4, 1, 16 / 9, 3]) {
		const image = fitCameraImage(box, ratio);
		assert.deepEqual(box, original);
		assert.ok(image.width <= box.width - 2 && image.height <= box.height - 47);
		assert.ok(Math.abs(image.width / image.height - ratio) < 1e-9);
	}
});

test('maximized preview uses the viewport and collapsed preview fits the sidebar', () => {
	assert.deepEqual(windowBounds('maximized', 320, 900, 600), { width: 900, height: 600 });
	assert.deepEqual(windowBounds('collapsed', 320, 900, 600), { width: 320, height: 46 });
});

test('session restores visibility and ignores old floating positions', () => {
	const state = { mode: 'collapsed', visible: false };
	assert.deepEqual(readWindowState(JSON.stringify(state)), state);
	for (const bad of [null, '{', '{"placement":{"width":500},"mode":"floating"}']) {
		assert.deepEqual(readWindowState(bad), { mode: 'docked', visible: true });
	}
});
