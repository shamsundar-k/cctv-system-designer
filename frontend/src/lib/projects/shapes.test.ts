import assert from 'node:assert/strict';
import { test } from 'node:test';
import { circleRing, distance, geometryFor, type Shape } from './shapes.ts';
import { validateProjectDesign } from './project-design.ts';
import { readProjectForm } from './project.ts';

const rectangle: Shape = {
	id: 'rectangle:1', type: 'rectangle', name: 'Building', folderId: null, points: [[1,2],[4,5]]
};
const snapshot = { revision: '0'.repeat(64), cameras: [], folders: [] };

test('opposite rectangle corners produce an axis-aligned closed ring', () => {
	assert.deepEqual(geometryFor(rectangle), {type:'Polygon',coordinates:[[[1,2],[4,2],[4,5],[1,5],[1,2]]]});
});
test('element identity includes type and geometry validation rejects invalid drafts', () => {
	const path = {...rectangle, type:'path', id:'path:1', points:[[0,0],[1,1],[1,2]]};
	assert.equal(validateProjectDesign({...snapshot,shapes:[rectangle,path]}), null);
	for (const shape of [
		{...path,id:'line:1'}, {...path,points:[[0,0],[1,1],[1,1]]},
		{...rectangle,points:[[0,0],[0,1]]}, {...rectangle,folderId:'9'},
		{...rectangle,type:'circle',id:'circle:1',points:[[0,0]],radius:Infinity}
	]) assert.ok(validateProjectDesign({...snapshot,shapes:[shape]}));
});
test('circle edges remain at the chosen radius at high latitude', () => {
	const ring = circleRing([5,80],500);
	assert.deepEqual(ring[0],ring.at(-1));
	for (const [x,y] of ring) assert.ok(Math.abs(distance([5,80],[x,y])-500)<0.001);
});
test('fractional opening zoom and increasing project thresholds', () => {
	const form = new FormData();
	form.set('zoom','17.25');
	assert.equal(readProjectForm(form).zoom,17.25);
	assert.deepEqual(readProjectForm(form).thresholds,[250,125,62.5,25]);
	form.set('Observe','125');
	assert.ok(readProjectForm(form).errors.thresholds);
});
