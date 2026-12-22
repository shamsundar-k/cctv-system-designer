import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PerspectiveCamera } from 'three';
import { groundMeasure } from './ground-measure.ts';
import { createPeopleEditor } from './people-editor.ts';

function fixture() {
	const canvas = Object.assign(new EventTarget(), {
		clientWidth: 200, clientHeight: 200, focus() {}, setPointerCapture() {}, hasPointerCapture: () => false,
		getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 200 })
	}) as unknown as HTMLCanvasElement;
	const camera = new PerspectiveCamera(90, 1);
	camera.position.z = 10;
	camera.updateMatrixWorld();
	const measure = groundMeasure(canvas, camera, () => {});
	measure.setLimit(10);
	const editor = createPeopleEditor(canvas, camera, measure, () => {});
	function send(type: string, x: number) {
		return canvas.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), {
			clientX: x, clientY: 100, pointerId: 1, isPrimary: true, button: 0, buttons: 1
		}));
	}
	function place(x: number) {
		editor.place(() => {});
		measure.move(x / 10, 0);
		measure.confirm();
		editor.group.updateMatrixWorld();
	}
	return { editor, measure, place, send };
}

test('moving and deleting one person preserves the other person and their position', () => {
	const { editor, place, measure } = fixture();
	place(2);
	place(-3);
	const [a, b] = editor.group.children;
	const start = b.position.clone();
	editor.cycle();
	editor.move(() => {});
	measure.move(0.2, 0);
	measure.confirm();
	assert.ok(Math.abs(a.position.x - 4) < 1e-6);
	editor.deleteSelected();
	assert.deepEqual(editor.group.children, [b]);
	assert.equal(editor.state().selection, null);
	assert.ok(b.position.equals(start));
	editor.cycle();
	assert.equal(editor.state().selection?.id, 2);
});

test('the model list selects by stable ID and tracks deletion and deselection', () => {
	const { editor, place } = fixture();
	place(2);
	place(-3);
	editor.select(1);
	assert.equal(editor.state().selection?.id, 1);
	editor.deleteSelected();
	place(5);
	assert.deepEqual(editor.state().ids, [2, 3]);
	editor.select(2);
	assert.equal(editor.state().selection?.id, 2);
	editor.select(0);
	assert.equal(editor.state().selection, null);
});

test('person drags claim the pointer and keep feet grounded', () => {
	const { editor, place, send } = fixture();
	place(2);
	const person = editor.group.children[0];
	assert.equal(send('pointerdown', 120), false);
	send('pointermove', 140);
	send('pointermove', 155);
	send('pointerup', 160);
	assert.ok(Math.abs(person.position.x - 6) < 1e-6);
	assert.equal(person.position.z, 0);
	assert.equal(send('pointerdown', 10), true);
	assert.equal(editor.state().selection, null);
});

test('escape and lost pointer capture roll back a drag', () => {
	const { editor, place, send } = fixture();
	place(2);
	const person = editor.group.children[0];
	const start = person.position.clone();
	for (const action of ['escape', 'pointercancel', 'lostpointercapture']) {
		send('pointerdown', 120);
		send('pointermove', 165);
		assert.ok(!person.position.equals(start));
		if (action === 'escape') editor.cancel();
		else send(action, 165);
		assert.ok(person.position.equals(start));
	}
	assert.equal(editor.group.children.length, 1);
});
