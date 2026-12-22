import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fitCameraImage, readPlacement, windowBounds } from './camera-window.ts';

test('floating image keeps its proportions when the viewport shrinks or optics change', () => {
	const saved = { left: 1210, top: 740, width: 650 };
	const box = windowBounds(saved, 'floating', 320, 300);
	assert.ok(box.left >= 0 && box.left + box.width <= 320);
	assert.ok(box.top >= 0 && box.top + box.height <= 300);
	for (const ratio of [0.4, 1, 16 / 9, 3]) {
		const image = fitCameraImage(box, ratio);
		assert.ok(image.width <= box.width && image.height <= box.height);
		assert.ok(Math.abs(image.width / image.height - ratio) < 1e-9);
	}
});

test('maximizing and collapsing preserve the saved floating rectangle', () => {
	const saved = { left: 80, top: 90, width: 400 };
	const full = windowBounds(saved, 'maximized', 900, 600);
	assert.deepEqual([full.left, full.top, full.width, full.height], [0, 0, 900, 600]);
	assert.equal(windowBounds(saved, 'collapsed', 900, 600).height, 46);
	const { left, top, width } = windowBounds(saved, 'floating', 900, 600);
	assert.deepEqual({ left, top, width }, saved);
});

test('session placement restores valid settings and ignores broken data', () => {
	const state = { placement: { left: 42, top: 100, width: 500 }, mode: 'collapsed', visible: false };
	assert.deepEqual(readPlacement(JSON.stringify(state)), state);
	for (const bad of [null, '{', '{"placement":{"width":"bad"},"mode":"other"}']) {
		assert.deepEqual(readPlacement(bad), { placement: {}, mode: 'floating', visible: true });
	}
});
