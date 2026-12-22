import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PerspectiveCamera } from 'three';
import { groundMeasure } from './ground-measure.ts';

function fixture() {
	const canvas = Object.assign(new EventTarget(), {
		getBoundingClientRect: () => ({ left: 10, top: 20, width: 200, height: 200 })
	});
	const camera = new PerspectiveCamera(90, 1);
	camera.position.z = 10;
	camera.updateMatrixWorld();
	const measure = groundMeasure(canvas as HTMLCanvasElement, camera, () => {});
	measure.setLimit(8);
	function send(type: string, clientX: number, pointerType = 'mouse', buttons = 0) {
		canvas.dispatchEvent(Object.assign(new Event(type), {
			clientX, clientY: 120, pointerType, buttons, button: 0, isPrimary: true
		}));
	}
	return { measure, send };
}

test('hover measures ground metres and clears outside the plane or when disabled', () => {
	const { measure, send } = fixture();
	send('pointermove', 160);
	assert.ok(Math.abs(measure.point!.length() - 5) < 1e-8);
	send('pointermove', 205);
	assert.equal(measure.point, null);
	measure.enable(false);
	send('pointermove', 160);
	assert.equal(measure.point, null);
	measure.dispose();
});

test('a tap leaves a marker while dragging, cancelling and disposing do not', () => {
	const { measure, send } = fixture();
	send('pointerdown', 160, 'touch', 1);
	send('pointerup', 160, 'touch');
	send('pointerleave', 160, 'touch');
	assert.ok(measure.point);
	send('pointerdown', 160, 'touch', 1);
	send('pointermove', 140, 'touch', 1);
	send('pointerup', 160, 'touch');
	assert.equal(measure.point, null);
	send('pointerdown', 160, 'touch', 1);
	send('pointercancel', 160, 'touch');
	send('pointerup', 160, 'touch');
	assert.equal(measure.point, null);
	measure.dispose();
	send('pointermove', 160);
	assert.equal(measure.point, null);
});
