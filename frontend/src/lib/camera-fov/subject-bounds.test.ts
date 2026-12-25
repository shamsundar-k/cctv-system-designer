import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BoxGeometry, Mesh, PerspectiveCamera } from 'three';
import { projectSubjectBounds } from './subject-bounds.ts';

test('selected subject bounds follow the mesh and clip at the image edge', () => {
	const camera = new PerspectiveCamera(90, 1, 0.1, 100);
	camera.updateMatrixWorld();
	const mesh = new Mesh(new BoxGeometry(1, 2, 0.5));
	mesh.position.set(0, 0, -5);
	const centred = projectSubjectBounds(mesh, camera);
	assert.ok(centred);
	assert.ok(Math.abs(centred.left + centred.width / 2 - 0.5) < 1e-9);
	mesh.position.x = 5;
	const clipped = projectSubjectBounds(mesh, camera);
	assert.ok(clipped);
	assert.equal(clipped.left + clipped.width, 1);
	assert.ok(clipped.width < centred.width);
	mesh.position.x = 6;
	assert.equal(projectSubjectBounds(mesh, camera), null);
});

test('clipping handles subjects crossing or behind the near plane', () => {
	const camera = new PerspectiveCamera(90, 1, 0.1, 100);
	camera.updateMatrixWorld();
	const mesh = new Mesh(new BoxGeometry(0.2, 0.2, 0.2));
	mesh.position.z = -0.15;
	const bounds = projectSubjectBounds(mesh, camera);
	assert.ok(bounds);
	assert.ok(bounds.left >= 0 && bounds.left + bounds.width <= 1);
	assert.ok(bounds.top >= 0 && bounds.top + bounds.height <= 1);
	mesh.position.z = 1;
	assert.equal(projectSubjectBounds(mesh, camera), null);
});
