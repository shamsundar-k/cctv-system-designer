import { kinds, type Shape } from './shapes.ts';
import type { FovCamera } from '../camera-fov/sample-lens.ts';
import { doriLevels, validThresholds } from '../camera-fov/dori.ts';
import { isCameraModelId } from '../cameras/fields.ts';
import { anglesAtFocalLength, hasUsableLens } from '../cameras/optics.ts';
import { MAX_MAP_LATITUDE } from './project.ts';

export type Coordinates = [longitude: number, latitude: number];
export type Appearance = { color?: string; icon?: string } | null;
export type ProjectFolder = { style?: Appearance; id: string; name: string; parentId: string | null };
export type ProjectElement = { style?: Appearance; id: string; name: string; folderId: string | null };
export type DoriThresholds = [identify: number, recognize: number, observe: number, detect: number];
export const DEFAULT_DORI_THRESHOLDS: Readonly<DoriThresholds> = [
	doriLevels[0].pixelsPerMetre, doriLevels[1].pixelsPerMetre, doriLevels[2].pixelsPerMetre, doriLevels[3].pixelsPerMetre
];
export const DORI_THRESHOLD_LIMITS = { min: 0.001, max: 9999999.999, step: 0.001 } as const;

export type ProjectCamera = ProjectElement & {
	type: 'camera';
	position: Coordinates;
	cameraModelId: string;
	focalLength: number;
	mountHeight: number;
	bearing: number;
	targetDistance: number;
	doriThresholds: DoriThresholds;
} & (
	| { aimMode: 'target'; targetHeight: number; tiltDown: null }
	| { aimMode: 'tilt'; targetHeight: null; tiltDown: number }
);

export type ProjectCameraModel = FovCamera & { active: boolean };
export type ProjectDesignSnapshot = { shapes: Shape[]; folders: ProjectFolder[]; cameras: ProjectCamera[]; revision: string };
export type ProjectDesign = ProjectDesignSnapshot & { thresholds: DoriThresholds; models: ProjectCameraModel[] };

export type AssignedProjectDesignIds = { shapes?: Record<string,string>; folders: Record<string, string>; cameras: Record<string, string> };
export type ProjectDesignSaveResult =
	| { status: 'saved'; design: ProjectDesign; assignedIds: AssignedProjectDesignIds }
	| { status: 'not-found' | 'conflict' }
	| { status: 'invalid'; message: string };
export type ProjectDesignRequestError = { status: 'error'; message: string };
export type ProjectDesignLoadResult = { status: 'loaded'; design: ProjectDesign } | ProjectDesignRequestError;

export function remapProjectDesignSelection(design: ProjectDesign, assignedIds: AssignedProjectDesignIds,
	selectedId: string | null, destination: string | null, hiddenCoverageIds: ReadonlySet<string>) {
	const cameraIds = new Set(design.cameras.map(camera => camera.id));
	const folderIds = new Set(design.folders.map(folder => folder.id));
	const cameraId = selectedId === null ? null : assignedIds.cameras[selectedId] ?? selectedId;
	const folderId = destination === null ? null : assignedIds.folders[destination] ?? destination;
	return {
		selectedId: cameraId !== null && cameraIds.has(cameraId) ? cameraId : null,
		destination: folderId !== null && folderIds.has(folderId) ? folderId : null,
		hiddenCoverageIds: new Set([...hiddenCoverageIds].map(id => assignedIds.cameras[id] ?? id).filter(id => cameraIds.has(id)))
	};
}

export const cameraNumberLimits = {
	focalLength: { min: 0.001, max: 99999.999, places: 3 },
	mountHeight: { min: 0.1, max: 100, places: 3 },
	bearing: { min: 0, max: 359.999999, places: 6 },
	targetDistance: { min: 0.001, max: 999999999.999, places: 3 },
	targetHeight: { min: 0, max: 999999999.999, places: 3 },
	tiltDown: { min: -90, max: 90, places: 6 }
} as const;
export type CameraNumberField = keyof typeof cameraNumberLimits;

// Draft IDs stay local to the editor until the first successful save.
export function isDraftId(value: string) {
	return /^new:[a-zA-Z0-9-]{1,80}$/.test(value);
}

function isDesignId(value: unknown): value is string {
	return typeof value === 'string' && (isCameraModelId(value) || isDraftId(value));
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validName(value: unknown): value is string {
	return typeof value === 'string' && value.trim().length > 0 && [...value].length <= 100;
}

function decimal(value: unknown, min: number, max: number, places = 3): value is number {
	if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) return false;
	const scaled = value * 10 ** places;
	return Math.abs(scaled - Math.round(scaled)) <= Number.EPSILON * Math.max(1, Math.abs(scaled)) * 4;
}

export function validProjectDoriThresholds(value: unknown): value is DoriThresholds {
	return Array.isArray(value) && validThresholds(value) && value.every(threshold =>
		decimal(threshold, DORI_THRESHOLD_LIMITS.min, DORI_THRESHOLD_LIMITS.max));
}

export function updateCameraDoriThresholds(camera: ProjectCamera, thresholds: unknown): ProjectCamera | null {
	return validProjectDoriThresholds(thresholds) ? { ...camera, doriThresholds: [...thresholds] } : null;
}

function validCameraNumber(field: CameraNumberField, value: unknown): value is number {
	const { min, max, places } = cameraNumberLimits[field];
	return decimal(value, min, max, places);
}

export function updateCameraNumber(camera: ProjectCamera, field: CameraNumberField, value: number, model?: ProjectCameraModel): ProjectCamera | null {
	if (!validCameraNumber(field, value)) return null;
	if (field === 'focalLength' && (!model || model.id !== camera.cameraModelId || !anglesAtFocalLength(model, value))) return null;
	if (field === 'targetHeight') return camera.aimMode === 'target' ? { ...camera, targetHeight: value } : null;
	if (field === 'tiltDown') return camera.aimMode === 'tilt' ? { ...camera, tiltDown: value } : null;
	return { ...camera, [field]: value };
}

export function replaceCameraModel(camera: ProjectCamera, model: ProjectCameraModel): ProjectCamera | null {
	if (!isPlaceableCameraModel(model)) return null;
	return {
		...camera, cameraModelId: model.id,
		focalLength: Math.max(model.minFocal, Math.min(model.maxFocal, camera.focalLength))
	};
}

// Target mode frames the target at the top centre of the image, as in the FOV simulator.
export function cameraTiltDown(camera: ProjectCamera, verticalFov: number): number | null {
	if (camera.aimMode === 'tilt') return camera.tiltDown;
	if (!Number.isFinite(verticalFov) || verticalFov <= 0 || verticalFov >= 180) return null;
	const tilt = Math.atan2(camera.mountHeight - camera.targetHeight, camera.targetDistance) * 180 / Math.PI + verticalFov / 2;
	return tilt <= 90 + 1e-10 ? Math.min(90, tilt) : null;
}

export function changeCameraAimMode(camera: ProjectCamera, aimMode: ProjectCamera['aimMode'], verticalFov: number): ProjectCamera {
	if (camera.aimMode === aimMode) return camera;
	if (aimMode === 'tilt') {
		const tilt = cameraTiltDown(camera, verticalFov) ?? (Number.isFinite(verticalFov) ? 90 : 0);
		return { ...camera, aimMode: 'tilt', targetHeight: null, tiltDown: Math.round(tilt * 1e6) / 1e6 };
	}
	const topRay = (camera.tiltDown! - verticalFov / 2) * Math.PI / 180;
	const height = Math.round((camera.mountHeight - camera.targetDistance * Math.tan(topRay)) * 1e3) / 1e3;
	return { ...camera, aimMode: 'target', tiltDown: null,
		targetHeight: Math.abs(topRay) < Math.PI / 2 && validCameraNumber('targetHeight', height) ? height : 0 };
}

export function convertCameraToTarget(camera: ProjectCamera, model: ProjectCameraModel | undefined): ProjectCamera {
	if (camera.aimMode === 'target') return camera;
	const angles = model && anglesAtFocalLength(model, camera.focalLength);
	return changeCameraAimMode(camera, 'target', angles?.verticalFov ?? NaN);
}

function validPosition(value: unknown): value is Coordinates {
	return Array.isArray(value) && value.length === 2 &&
		typeof value[0] === 'number' && Number.isFinite(value[0]) && Math.abs(value[0]) <= 180 &&
		typeof value[1] === 'number' && Number.isFinite(value[1]) && Math.abs(value[1]) <= MAX_MAP_LATITUDE;
}

export function isPlaceableCameraModel(model: ProjectCameraModel) {
	return model.active && isCameraModelId(model.id) && hasUsableLens(model) &&
		decimal(model.minFocal, 0.001, 99999.999) && decimal(model.maxFocal, 0.001, 99999.999) &&
		decimal(model.resolutionWidth, 1, 2147483647, 0) && decimal(model.resolutionHeight, 1, 2147483647, 0);
}

export function createCameraDraft(cameras: ProjectCamera[], model: ProjectCameraModel, position: Coordinates,
	folderId: string | null = null): ProjectCamera | null {
	if (!isPlaceableCameraModel(model) || !validPosition(position) || (folderId !== null && !isDesignId(folderId))) return null;
	const names = new Set(cameras.map(camera => camera.name.trim().toLowerCase()));
	const ids = new Set(cameras.map(camera => camera.id));
	const firstThresholds = cameras[0]?.doriThresholds;
	const thresholds = firstThresholds && cameras.every(camera =>
		camera.doriThresholds.every((value, index) => value === firstThresholds[index]))
		? firstThresholds : DEFAULT_DORI_THRESHOLDS;
	let number = 1;
	while (names.has(`camera ${number}`) || ids.has(`new:camera-${number}`)) number++;
	return {
		id: `new:camera-${number}`, type: 'camera', name: `Camera ${number}`, folderId,
		position: [...position], cameraModelId: model.id, focalLength: model.minFocal,
		mountHeight: 4, bearing: 0, aimMode: 'target', targetDistance: 30, targetHeight: 0,
		tiltDown: null, doriThresholds: [...thresholds]
	};
}

export function createFolderDraft(folders: ProjectFolder[], name: string, parentId: string | null): ProjectFolder | null {
	const trimmed = name.trim();
	if (!validName(trimmed) || (parentId !== null && !folders.some(folder => folder.id === parentId))) return null;
	const ids = new Set(folders.map(folder => folder.id));
	let number = 1;
	while (ids.has(`new:folder-${number}`)) number++;
	return { id: `new:folder-${number}`, name: trimmed, parentId };
}

export function moveCameraToFolder(camera: ProjectCamera, folderId: string | null, folders: ProjectFolder[]): ProjectCamera | null {
	if (folderId !== null && !folders.some(folder => folder.id === folderId)) return null;
	return camera.folderId === folderId ? camera : { ...camera, folderId };
}

export function removeProjectFolder(folders: ProjectFolder[], cameras: ProjectCamera[], folderId: string) {
	const removed = folders.find(folder => folder.id === folderId);
	if (!removed) return null;
	const ids = new Set([folderId]);
	for (const id of ids) for (const folder of folders) if (folder.parentId === id) ids.add(folder.id);
	return {
		ids, parentId: removed.parentId,
		folders: folders.filter(folder => !ids.has(folder.id)),
		cameras: cameras.filter(camera => !camera.folderId || !ids.has(camera.folderId))
	};
}

function validStyle(style: unknown) {
	return style == null || (isRecord(style) && !Array.isArray(style) &&
		(style.color === undefined || (typeof style.color === 'string' && /^#[a-f0-9]{6}$/i.test(style.color))) &&
		(style.icon === undefined || ['pin','dot','square'].includes(String(style.icon)) && typeof style.icon === 'string'));
}

function validShape(item: unknown): item is Shape {
	if (!isRecord(item) || typeof item.id !== 'string' || !kinds.some(k => k === item.type) ||
		!item.id.startsWith(item.type + ':') || !isDesignId(item.id.slice(item.id.indexOf(':')+1)) ||
		!validName(item.name) || !validStyle(item.style) || (item.folderId !== null && !isDesignId(item.folderId))) return false;
	const points = item.points;
	if (!Array.isArray(points) || !points.every(validPosition) ||
		points.some(([x,y],i) => i && x===points[i-1][0] && y===points[i-1][1])) return false;
	switch (item.type) {
		case 'marker': return points.length === 1;
		case 'circle': return points.length === 1 && typeof item.radius === 'number' && Number.isFinite(item.radius) && item.radius>0;
		case 'rectangle': return points.length === 2 && points[0][0]!==points[1][0] && points[0][1]!==points[1][1];
		case 'line': return points.length === 2;
		default: return points.length >= 3 && (item.type !== 'polygon' || JSON.stringify(points[0]) !== JSON.stringify(points.at(-1)));
	}
}

function validFolder(value: unknown): value is ProjectFolder {
	return isRecord(value) && isDesignId(value.id) && validName(value.name) &&
		(value.parentId === null || isDesignId(value.parentId));
}

function validCamera(value: unknown): value is ProjectCamera {
	if (!isRecord(value) || value.type !== 'camera' || !isDesignId(value.id) || !validName(value.name) ||
		(value.folderId !== null && !isDesignId(value.folderId)) || !validPosition(value.position) ||
		typeof value.cameraModelId !== 'string' || !isCameraModelId(value.cameraModelId) ||
		!validCameraNumber('focalLength', value.focalLength) || !validCameraNumber('mountHeight', value.mountHeight) ||
		!validCameraNumber('bearing', value.bearing) || !validCameraNumber('targetDistance', value.targetDistance) ||
		!validProjectDoriThresholds(value.doriThresholds)) return false;
	return (value.aimMode === 'target' && validCameraNumber('targetHeight', value.targetHeight) && value.tiltDown === null);
}

export function validateProjectDesign(value: unknown): string | null {
	if (!isRecord(value) || typeof value.revision !== 'string' || !/^[a-f0-9]{64}$/.test(value.revision) ||
		!Array.isArray(value.shapes) || !value.shapes.every(validShape) ||
		!Array.isArray(value.folders) || !value.folders.every(validFolder) ||
		!Array.isArray(value.cameras) || !value.cameras.every(validCamera)) return 'Invalid project design.';
	const folders = new Map(value.folders.map(folder => [folder.id, folder]));
	if (new Set(value.shapes.map(s => s.id)).size !== value.shapes.length ||
		value.shapes.some(s => s.folderId !== null && !folders.has(s.folderId))) return 'Invalid element or folder.';
	if ([...value.folders,...value.cameras].some(item => !validStyle(item.style))) return 'Invalid appearance.';
	if (folders.size !== value.folders.length || new Set(value.cameras.map(camera => camera.id)).size !== value.cameras.length) {
		return 'Duplicate folder or camera IDs.';
	}
	for (const folder of folders.values()) {
		const ancestors = new Set([folder.id]);
		let parentId = folder.parentId;
		while (parentId !== null) {
			const parent = folders.get(parentId);
			if (!parent || ancestors.has(parentId)) return 'Invalid folder hierarchy.';
			ancestors.add(parentId);
			parentId = parent.parentId;
		}
	}
	if (value.cameras.some(camera => camera.folderId !== null && !folders.has(camera.folderId))) {
		return 'Camera folder not found.';
	}
	return null;
}
