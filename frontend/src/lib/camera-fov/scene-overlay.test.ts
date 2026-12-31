import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OrthographicCamera } from 'three';
import { fitDrawing } from './drawing-view.ts';
import { projectFov, sampleSettings } from './geometry.ts';
import { defaultLayers } from './layers.ts';
import { drawOverlay } from './scene-overlay.ts';

test('side view labels target, maximum ground distance and camera height at narrow and wide sizes', (t) => {
	const original = globalThis.getComputedStyle;
	globalThis.getComputedStyle = () => ({ getPropertyValue: (name: string) => name } as unknown as CSSStyleDeclaration);
	t.after(() => {
		if (original) globalThis.getComputedStyle = original;
		else Reflect.deleteProperty(globalThis, 'getComputedStyle');
	});

	for (const [width, height] of [[320, 300], [350, 300], [1000, 400]]) {
		for (const [targetHeight, distances] of [
			[0, ['Target / Max 30 m']],
			[2, ['Target 30 m', 'Max 60 m']],
			[3.8, ['Target 30 m', 'Max 600 m (off view)']],
			[4, ['Target 30 m', 'Max: no ground intersection']],
			[8, ['Target 30 m', 'Max: no ground intersection']],
			[100, ['Target 30 m', 'Max: no ground intersection']]
		] as const) {
			const model = projectFov({ ...sampleSettings, targetHeight });
			assert.ok(model);
			const camera = new OrthographicCamera();
			const labels: string[] = [];
			const colors = new Map<string, string>();
			const noop = () => {};
			const ctx = {
				canvas: {}, clearRect: noop, beginPath: noop, moveTo: noop, lineTo: noop, stroke: noop,
				arc: noop, fill: noop, roundRect: noop, save: noop, translate: noop, rotate: noop, restore: noop,
				measureText: (text: string) => ({ width: text.length * 7 }),
				fillText: (text: string) => {
					labels.push(text);
					colors.set(text, String(ctx.fillStyle));
				}
			} as unknown as CanvasRenderingContext2D;

			fitDrawing(camera, 'side', model, width, height);
			drawOverlay(ctx, camera, width, height, 0, 'side', [], undefined, model, defaultLayers, null, null, null);
			for (const expected of [...distances, 'Camera height 4 m']) {
				assert.ok(labels.includes(expected), `Missing ${expected} at ${width} × ${height}: ${labels.join(', ')}`);
			}
			assert.deepEqual(labels.filter(text => /^(Target (?!height )|Max[: ])/.test(text)), distances);
			assert.equal(colors.get('Camera height 4 m'), '--color-text-primary');
			for (const distance of distances) {
				assert.equal(colors.get(distance), distance.startsWith('Max') ? '--color-info' : '--color-success');
			}
			if (targetHeight > 0) {
				assert.ok(labels.includes(`Target height ${targetHeight} m`), `Missing target height at ${width} × ${height}: ${labels.join(', ')}`);
				assert.equal(colors.get(`Target height ${targetHeight} m`), '--color-success');
			} else {
				assert.ok(labels.every(text => !text.startsWith('Target height ')));
			}
			const blind = labels.find(text => text.startsWith('Blind '));
			if (blind) assert.equal(colors.get(blind), '--color-error');

			labels.length = 0;
			drawOverlay(ctx, camera, width, height, 0, 'side', [], undefined, model, { ...defaultLayers, dimensions: false }, null, null, null);
			assert.deepEqual(labels, []);

			labels.length = 0;
			fitDrawing(camera, 'top', model, width, height);
			drawOverlay(ctx, camera, width, height, 0, 'top', [], undefined, model, defaultLayers, null, null, null);
			assert.ok(labels.every(text => !/^(Target |Max[: ]|Camera height )/.test(text)));

			labels.length = 0;
			drawOverlay(ctx, camera, width, height, 0, 'orbit', [], undefined, model, defaultLayers, null, null, null);
			assert.ok(labels.every(text => !/^(Target |Max[: ]|Camera height )/.test(text)));
		}
	}
});
