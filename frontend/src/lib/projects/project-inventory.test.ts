import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filterInventoryItems, folderOptions, matchingInventoryFolders } from '../maps/inventory.ts';
import { createCameraDraft, createFolderDraft, moveCameraToFolder, remapProjectDesignSelection, removeProjectFolder, validateProjectDesign,
	type ProjectCameraModel, type ProjectDesignSnapshot, type ProjectFolder } from './project-design.ts';

const model: ProjectCameraModel = {
	id: '25', label: 'Generic camera', active: true, resolutionWidth: 1920, resolutionHeight: 1080,
	minFocal: 2.8, maxFocal: 2.8, minHorizontal: 100, maxHorizontal: 100, minVertical: 55, maxVertical: 55
};
const revision = '0'.repeat(64);

function inventory(): ProjectDesignSnapshot {
	const folders: ProjectFolder[] = [
		{ id: '1', name: 'Building', parentId: null },
		{ id: '2', name: 'Entrance', parentId: '1' },
		{ id: '3', name: 'Parking', parentId: '2' },
		{ id: '4', name: 'Other', parentId: null }
	];
	const first = { ...createCameraDraft([], model, [77.59, 12.97], '2')!, name: 'Entrance Camera' };
	const second = { ...createCameraDraft([first], model, [77.60, 12.98], '3')!, name: 'Parking Camera' };
	const third = { ...createCameraDraft([first, second], model, [77.61, 12.99])!, name: 'Root Camera' };
	return { revision, shapes: [], folders, cameras: [first, second, third] };
}

test('folder paths support production null roots and lab undefined roots', () => {
	const { folders } = inventory();
	const paths = folderOptions(folders);
	assert.deepEqual(paths.map(folder => folder.path), ['Building', 'Building › Entrance', 'Building › Entrance › Parking', 'Other']);
	assert.deepEqual(folderOptions([{ id: 'a', name: 'Lab folder' }, { id: 'b', name: 'Child', parentId: 'a' }]),
		[{ id: 'a', path: 'Lab folder' }, { id: 'b', path: 'Lab folder › Child' }]);
});

test('inventory search is case-insensitive and includes only the ancestors of matching cameras', () => {
	const { cameras, folders } = inventory();
	const matched = filterInventoryItems(cameras, '  PARKING  ', []);
	assert.deepEqual(matched.map(camera => camera.name), ['Parking Camera']);
	assert.deepEqual(matchingInventoryFolders(folders, matched).map(folder => folder.id), ['1', '2', '3']);
	assert.equal(filterInventoryItems(cameras, '', ['line']).length, 0);
	assert.equal(filterInventoryItems(cameras, '', ['camera']).length, 3);
	assert.deepEqual(matchingInventoryFolders(folders, filterInventoryItems(cameras, 'root camera', [])), []);
});

test('creates uniquely identified nested folders and places cameras directly in them', () => {
	const snapshot = inventory();
	const folder = createFolderDraft(snapshot.folders, '  Floor 1  ', '1');
	assert.ok(folder);
	assert.deepEqual(folder, { id: 'new:folder-1', name: 'Floor 1', parentId: '1' });
	const child = createFolderDraft([...snapshot.folders, folder], 'Reception', folder.id);
	assert.ok(child);
	assert.equal(child.parentId, folder.id);
	assert.notEqual(child.id, folder.id);
	const placed = createCameraDraft(snapshot.cameras, model, [77.62, 12.98], child.id)!;
	assert.equal(placed.folderId, child.id);
	assert.equal(validateProjectDesign({ ...snapshot, folders: [...snapshot.folders, folder, child], cameras: [...snapshot.cameras, placed] }), null);
	assert.equal(createFolderDraft([], ' ', null), null);
	assert.equal(createFolderDraft([], 'A'.repeat(101), null), null);
	assert.equal(createFolderDraft([], 'Missing parent', '9'), null);
});

test('moving a camera changes only its folder and permits moving it back to the project root', () => {
	const { folders, cameras } = inventory();
	const camera = cameras[0];
	const moved = moveCameraToFolder(camera, '4', folders);
	assert.ok(moved);
	assert.deepEqual(moved, { ...camera, folderId: '4' });
	assert.deepEqual(moveCameraToFolder(moved, null, folders), { ...camera, folderId: null });
	assert.equal(moveCameraToFolder(camera, '9', folders), null);
	assert.equal(moveCameraToFolder(camera, '2', folders), camera);
});

test('removing a folder removes its entire subtree and preserves unrelated elements', () => {
	const snapshot = inventory();
	const removed = removeProjectFolder(snapshot.folders, snapshot.cameras, '2');
	assert.ok(removed);
	assert.equal(removed.parentId, '1');
	assert.deepEqual(removed.folders.map(folder => [folder.id, folder.parentId]), [['1', null], ['4', null]]);
	assert.deepEqual(removed.cameras.map(camera => camera.folderId), [null]);
	assert.deepEqual(removed.cameras.map(camera => camera.id), [snapshot.cameras[2].id]);
	assert.equal(validateProjectDesign({ revision, shapes: [], folders: removed.folders, cameras: removed.cameras }), null);
	assert.equal(removeProjectFolder(snapshot.folders, snapshot.cameras, '9'), null);
	const rootRemoved = removeProjectFolder(removed.folders, removed.cameras, '1');
	assert.ok(rootRemoved);
	assert.equal(rootRemoved.parentId, null);
	assert.equal(rootRemoved.folders.find(folder => folder.id === '3'), undefined);
	assert.equal(rootRemoved.cameras[0].folderId, null);
});

test('saving remaps selected camera, destination folder and hidden coverage to database IDs', () => {
	const snapshot = inventory();
	const saved = { ...snapshot, thresholds:snapshot.cameras[0].doriThresholds, models: [model], folders: [...snapshot.folders, { id: '20', name: 'New folder', parentId: null }],
		cameras: [{ ...snapshot.cameras[0], id: '30', folderId: '20' }] };
	const oldCameraId = snapshot.cameras[0].id;
	const selection = remapProjectDesignSelection(saved, { cameras: { [oldCameraId]: '30' }, folders: { 'new:folder-1': '20' } },
		oldCameraId, 'new:folder-1', new Set([oldCameraId, snapshot.cameras[1].id]));
	assert.equal(selection.selectedId, '30');
	assert.equal(selection.destination, '20');
	assert.deepEqual([...selection.hiddenCoverageIds], ['30']);
	const reloaded = remapProjectDesignSelection(saved, { cameras: {}, folders: {} }, '99', '99', new Set(['30', '99']));
	assert.equal(reloaded.selectedId, null);
	assert.equal(reloaded.destination, null);
	assert.deepEqual([...reloaded.hiddenCoverageIds], ['30']);
});
