import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cameraTiltDown, changeCameraAimMode, convertCameraToTarget, createCameraDraft, isPlaceableCameraModel, replaceCameraModel,
	updateCameraNumber, validateProjectDesign, type ProjectCameraModel, type ProjectDesignSnapshot } from './project-design.ts';
import { cameraMapFeatures } from './camera-map.ts';
import { anglesAtFocalLength } from '../cameras/optics.ts';
import { projectFov } from '../camera-fov/geometry.ts';

function design(): ProjectDesignSnapshot {
	return {
		shapes: [], revision: '0'.repeat(64),
		folders: [{ id: 'new:entrance', name: 'Entrance', parentId: null }],
		cameras: [{
			id: 'new:camera-1', type: 'camera', name: 'Camera 1', folderId: 'new:entrance',
			position: [77.5946, 12.9716], cameraModelId: '25', focalLength: 2.8, mountHeight: 4,
			bearing: 90, aimMode: 'target', targetDistance: 30, targetHeight: 0, tiltDown: null,
			doriThresholds: [250, 125, 62.5, 25]
		}]
	};
}

test('validates a camera placement and an empty project', () => {
	assert.equal(validateProjectDesign(design()), null);
	assert.equal(validateProjectDesign({ ...design(), cameras: [], folders: [] }), null);
});

test('rejects cameras with missing catalog models, invalid aiming or coordinates', () => {
	const snapshot = design();
	const camera = snapshot.cameras[0];
	for (const change of [{ cameraModelId: '' }, { focalLength: 0 }, { tiltDown: 0 }, { position: [181, 0] }]) {
		assert.notEqual(validateProjectDesign({ ...snapshot, cameras: [{ ...camera, ...change }] }), null);
	}
	assert.equal(validateProjectDesign({ ...snapshot, cameras: [{ ...camera, aimMode: 'tilt', tiltDown: 20, targetHeight: null }] }), 'Invalid project design.');
});

test('rejects missing folders, duplicate IDs and circular folders', () => {
	const snapshot = design();
	assert.notEqual(validateProjectDesign({ ...snapshot, folders: [] }), null);
	assert.notEqual(validateProjectDesign({ ...snapshot, cameras: [...snapshot.cameras, ...snapshot.cameras] }), null);
	assert.notEqual(validateProjectDesign({ ...snapshot, folders: [
		{ ...snapshot.folders[0], parentId: 'new:child' },
		{ id: 'new:child', name: 'Child', parentId: 'new:entrance' }
	] }), null);
});

test('rejects invalid thresholds and out-of-range or overprecision camera settings', () => {
	const snapshot = design();
	for (const change of [{ doriThresholds: [250, 125, 25, 25] }, { bearing: 360 }, { mountHeight: 4.0009 }, { targetDistance: Infinity }]) {
		assert.notEqual(validateProjectDesign({ ...snapshot, cameras: [{ ...snapshot.cameras[0], ...change }] }), null);
	}
});

const catalogModel: ProjectCameraModel = {
	id: '25', label: 'GENERIC 4MP VARIFOCAL', active: true, resolutionWidth: 2560, resolutionHeight: 1440,
	minFocal: 2.8, maxFocal: 12, minHorizontal: 30, maxHorizontal: 100, minVertical: 17, maxVertical: 55
};

test('places a selected catalog model with valid defaults and a unique draft ID and name', () => {
	const snapshot = design();
	const camera = createCameraDraft(snapshot.cameras, catalogModel, [77.59, 12.97]);
	assert.ok(camera);
	assert.equal(camera.id, 'new:camera-2');
	assert.equal(camera.name, 'Camera 2');
	assert.equal(camera.cameraModelId, catalogModel.id);
	assert.equal(camera.focalLength, catalogModel.minFocal);
	assert.equal(camera.mountHeight, 4);
	assert.equal(camera.aimMode, 'target');
	assert.equal(validateProjectDesign({ ...snapshot, cameras: [...snapshot.cameras, camera] }), null);
});

test('new cameras inherit common project DORI thresholds', () => {
	const first = createCameraDraft([], catalogModel, [0, 0])!;
	first.doriThresholds = [300, 150, 75, 30];
	const second = createCameraDraft([first], catalogModel, [0, 0])!;
	assert.deepEqual(second.doriThresholds, first.doriThresholds);
	assert.notEqual(second.doriThresholds, first.doriThresholds);
	second.doriThresholds = [250, 125, 62.5, 25];
	assert.deepEqual(createCameraDraft([first, second], catalogModel, [0, 0])?.doriThresholds, [250, 125, 62.5, 25]);
});

test('accepts catalog fixed lenses and rejects unconfigured, inactive or unusable models', () => {
	const fixed = { ...catalogModel, maxFocal: 2.8, minHorizontal: 100, minVertical: 55 };
	assert.equal(isPlaceableCameraModel(fixed), true);
	assert.equal(createCameraDraft([], fixed, [0, 0])?.focalLength, 2.8);
	for (const invalid of [
		{ ...catalogModel, id: 'manual' }, { ...catalogModel, active: false },
		{ ...catalogModel, minFocal: 0 }, { ...catalogModel, minHorizontal: 0 },
		{ ...catalogModel, resolutionWidth: null }, { ...catalogModel, resolutionHeight: 0 }
	]) {
		assert.equal(isPlaceableCameraModel(invalid), false);
		assert.equal(createCameraDraft([], invalid, [0, 0]), null);
	}
	assert.equal(createCameraDraft([], catalogModel, [181, 0]), null);
	assert.equal(createCameraDraft([], catalogModel, [0, 86]), null);
});

test('renders one point for each camera and marks only the selected camera', () => {
	const first = createCameraDraft([], catalogModel, [77.59, 12.97]);
	assert.ok(first);
	const second = createCameraDraft([first], catalogModel, [77.6, 12.98]);
	assert.ok(second);
	const markers = cameraMapFeatures([first, second], second.id);
	assert.equal(markers.features.length, 2);
	assert.deepEqual(markers.features[0].geometry, { type: 'Point', coordinates: first.position });
	assert.deepEqual(markers.features.map(feature => feature.properties?.selected), [false, true]);
	assert.deepEqual(cameraMapFeatures([], null).features, []);
});

test('edits installation and focal length without storing derived optics', () => {
	const camera = createCameraDraft([], catalogModel, [77.59, 12.97])!;
	const zoomed = updateCameraNumber(camera, 'focalLength', 8, catalogModel);
	assert.ok(zoomed);
	assert.equal(zoomed.focalLength, 8);
	assert.notEqual(anglesAtFocalLength(catalogModel, zoomed.focalLength)?.horizontalFov, anglesAtFocalLength(catalogModel, camera.focalLength)?.horizontalFov);
	assert.equal('horizontalFov' in zoomed, false);
	assert.equal(updateCameraNumber(zoomed, 'focalLength', 13, catalogModel), null);
	assert.equal(updateCameraNumber(zoomed, 'mountHeight', 0.05), null);
	assert.equal(updateCameraNumber(zoomed, 'bearing', 360), null);
	assert.equal(updateCameraNumber(zoomed, 'bearing', 180.123456)?.bearing, 180.123456);
	assert.equal(updateCameraNumber(zoomed, 'targetDistance', 300)?.targetDistance, 300);
	assert.equal(updateCameraNumber(zoomed, 'targetHeight', 1.5)?.targetHeight, 1.5);
});

test('changing catalog model clamps the focal length and preserves camera placement and installation', () => {
	const camera = createCameraDraft([], catalogModel, [77.59, 12.97])!;
	const replacement = { ...catalogModel, id: '26', minFocal: 6, maxFocal: 6, minHorizontal: 70, maxHorizontal: 70, minVertical: 40, maxVertical: 40 };
	const changed = replaceCameraModel(camera, replacement);
	assert.ok(changed);
	assert.equal(changed.cameraModelId, replacement.id);
	assert.equal(changed.focalLength, 6);
	assert.deepEqual(changed.position, camera.position);
	assert.equal(changed.id, camera.id);
	assert.equal(changed.mountHeight, camera.mountHeight);
	assert.equal(replaceCameraModel(camera, { ...replacement, active: false }), null);
});

test('target tilt matches the simulator and switching modes retains the orientation when representable', () => {
	const camera = createCameraDraft([], catalogModel, [77.59, 12.97])!;
	const angles = anglesAtFocalLength(catalogModel, camera.focalLength)!;
	const expected = projectFov({ ...angles, height: camera.mountHeight, direction: camera.bearing, targetDistance: camera.targetDistance, targetHeight: 0 });
	const tilt = cameraTiltDown(camera, angles.verticalFov);
	assert.equal(tilt, expected?.optics.tiltDownDeg);
	const direct = changeCameraAimMode(camera, 'tilt', angles.verticalFov);
	assert.equal(direct.aimMode, 'tilt');
	assert.equal(direct.targetHeight, null);
	assert.ok(Math.abs(direct.tiltDown! - tilt!) < 1e-6);
	assert.equal(updateCameraNumber(direct, 'targetHeight', 3), null);
	assert.equal(updateCameraNumber(direct, 'tiltDown', -45)?.tiltDown, -45);
	assert.equal(updateCameraNumber(direct, 'tiltDown', 91), null);
	const target = changeCameraAimMode(direct, 'target', angles.verticalFov);
	assert.deepEqual(convertCameraToTarget(direct, catalogModel), target);
	assert.equal(convertCameraToTarget(camera, catalogModel), camera);
	assert.equal(target.aimMode, 'target');
	assert.equal(target.tiltDown, null);
	assert.equal(target.targetHeight, 0);
	assert.equal(target.targetDistance, camera.targetDistance);
});

test('impossible target framing is reported and mode changes remain valid', () => {
	const camera = createCameraDraft([], catalogModel, [77.59, 12.97])!;
	const nearby = updateCameraNumber(camera, 'targetDistance', 0.001)!;
	assert.equal(cameraTiltDown(nearby, 55), null);
	const direct = changeCameraAimMode(nearby, 'tilt', 55);
	assert.equal(direct.tiltDown, 90);
	const upward = updateCameraNumber(direct, 'tiltDown', -90)!;
	const target = changeCameraAimMode(upward, 'target', 55);
	assert.equal(target.aimMode, 'target');
	assert.equal(target.targetHeight, 0);
	assert.equal(validateProjectDesign({ ...design(), folders: [], cameras: [target] }), null);
});
