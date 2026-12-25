import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PerspectiveCamera, Raycaster, Vector3 } from 'three';
import { cameraViewLayer } from './camera-view.ts';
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
	function place(x: number, y = 0) {
		editor.place(() => {});
		measure.move(x / 10, y / 10);
		measure.confirm();
		editor.group.updateMatrixWorld();
	}
	return { editor, measure, place, send };
}

test('a wall blocks sight lines to a person behind it and can be removed independently', () => {
	const { editor, measure, place } = fixture();
	place(0, 9);
	editor.place(() => {}, 'wall');
	measure.move(-0.2, 0.65);
	measure.confirm();
	assert.equal(editor.group.children.length, 1);
	measure.confirm();
	assert.equal(editor.group.children.length, 1);
	measure.move(0.4, 0);
	measure.confirm();
	editor.group.updateMatrixWorld();
	const [person, wall] = editor.group.children;
	assert.deepEqual(editor.state().models, [
		{ id: 1, kind: 'person' }, { id: 2, kind: 'wall' }
	]);
	const origin = new Vector3(0, 0, 4);
	const ray = new Raycaster();
	ray.layers.set(cameraViewLayer);
	for (const height of [0, 1.7]) {
		const target = new Vector3(0, 9, height);
		ray.set(origin, target.clone().sub(origin).normalize());
		assert.ok(ray.intersectObject(wall)[0].distance < target.distanceTo(origin));
	}
	editor.resizeWall(2, 'height', 1);
	editor.group.updateMatrixWorld();
	assert.equal(ray.intersectObject(wall).length, 0);
	editor.resizeWall(2, 'height', 2.5);
	editor.group.updateMatrixWorld();
	assert.ok(ray.intersectObject(wall).length > 0);

	const centre = wall.position.clone();
	const angle = wall.rotation.z;
	editor.resizeWall(2, 'length', 6);
	editor.resizeWall(2, 'thickness', 0.4);
	editor.resizeWall(2, 'length', -1);
	editor.resizeWall(2, 'height', NaN);
	assert.deepEqual(editor.state().selection?.dimensions, { length: 6, height: 2.5, thickness: 0.4 });
	assert.ok(wall.position.equals(centre));
	assert.equal(wall.rotation.z, angle);

	editor.deleteSelected();
	assert.deepEqual(editor.group.children, [person]);
	assert.equal(ray.intersectObjects(editor.group.children).some(hit => hit.object === wall), false);
	editor.select(1);
	editor.resizeWall(1, 'height', 3);
	assert.equal(person.scale.z, 1);
	editor.dispose();
});

test('a drawn wall follows the segment and keeps its direction and length when moved', () => {
	const { editor, measure } = fixture();
	editor.place(() => {}, 'wall');
	measure.move(-0.1, -0.1);
	measure.confirm();
	editor.cancel();
	assert.equal(editor.wallStart, null);
	assert.equal(measure.picking, false);
	assert.equal(editor.group.children.length, 0);

	editor.place(() => {}, 'wall');
	measure.move(-0.1, -0.1);
	measure.confirm();
	measure.move(0.3, 0.4);
	measure.confirm();
	editor.group.updateMatrixWorld();
	const [wall] = editor.group.children;
	assert.ok(wall.localToWorld(new Vector3(-0.5, 0, 0)).distanceTo(new Vector3(-1, -1, 0)) < 1e-8);
	assert.ok(wall.localToWorld(new Vector3(0.5, 0, 0)).distanceTo(new Vector3(2, 3, 0)) < 1e-8);
	const angle = wall.rotation.z;
	editor.move(() => {});
	measure.move(0.2, 0);
	measure.confirm();
	assert.ok(Math.abs(wall.position.x - 2.5) < 1e-8);
	assert.ok(Math.abs(wall.scale.x - 5) < 1e-8);
	assert.equal(wall.rotation.z, angle);
	editor.dispose();
});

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
	assert.deepEqual(editor.state().models.map(model => model.id), [2, 3]);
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

test('clearing removes all models, cancels placement and allows adding again', () => {
	const { editor, measure, place } = fixture();
	place(2);
	place(-3);
	editor.place(() => assert.fail('Cancelled placement must not complete'));
	measure.move(0.2, 0);
	editor.clearScene();
	measure.confirm();
	assert.deepEqual(editor.state(), { models: [], selection: null, dragging: false });
	assert.equal(editor.group.children.length, 0);
	assert.equal(measure.picking, false);
	place(1);
	assert.equal(editor.group.children.length, 1);
	assert.deepEqual(editor.state().models.map(model => model.id), [3]);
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
