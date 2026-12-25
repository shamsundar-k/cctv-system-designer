import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Box3, Vector3 } from 'three';
import { createPersonModel } from './reference-people.ts';

test('manual placements share one model with independent ground positions and face the pole', () => {
	const model = createPersonModel();
	const first = model.place(-2, 5);
	const second = model.place(10, -3);
	assert.equal(first.geometry, second.geometry);
	assert.deepEqual(first.position.toArray(), [-2, 5, 0]);
	assert.deepEqual(second.position.toArray(), [10, -3, 0]);
	for (const person of [first, second]) {
		const box = new Box3().setFromObject(person);
		assert.equal(box.min.z, 0);
		assert.ok(Math.abs(box.max.z - 1.7) < 1e-6);
		const facing = new Vector3(0, 1, 0).applyQuaternion(person.quaternion);
		assert.ok(facing.dot(person.position.clone().normalize()) < -0.99999);
	}
	model.dispose();
});
