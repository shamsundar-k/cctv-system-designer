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

test('one ground pick accepts a single tap with measurement off and ignores drags and misses', () => {
	const { measure, send } = fixture();
	const hits: number[] = [];
	measure.enable(false);
	measure.pick((hit) => hits.push(Math.round(hit.x)));
	send('pointerdown', 160, 'mouse', 1);
	send('pointermove', 140, 'mouse', 1);
	send('pointerup', 160);
	send('pointerdown', 205);
	send('pointerup', 205);
	assert.deepEqual(hits, []);
	for (const x of [160, 130]) {
		send('pointerdown', x, 'touch', 1);
		send('pointerup', x, 'touch');
	}
	assert.deepEqual(hits, [5]);
	assert.equal(measure.point, null);
	measure.dispose();
});

test('keyboard picks can be cancelled or confirmed at the cursor', () => {
	const { measure } = fixture();
	const hits: number[] = [];
	measure.pick(() => assert.fail('cancelled placement'));
	measure.move(0.1, 0);
	measure.pick(null);
	measure.confirm();
	measure.pick((hit) => hits.push(Math.round(hit.x)));
	measure.move(0.1, 0);
	measure.move(0.2, 0);
	measure.confirm();
	assert.deepEqual(hits, [3]);
	measure.dispose();
});
