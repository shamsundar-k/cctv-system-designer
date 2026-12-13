import type { Measurement } from './measurements';
import type { MapElement } from './mock-project';

export type Folder = { id: string; name: string; parentId?: string };
export type InventoryView = 'types' | 'folders';
export type InventoryItem = MapElement | (Omit<Measurement, 'id' | 'name'> & { id: string; name: string; type: 'measurement'; measurementId: number; temporary: boolean });

export const elementTypes = [
	{ type: 'camera', label: 'Cameras' },
	{ type: 'line', label: 'Lines' },
	{ type: 'zone', label: 'Polygons' },
	{ type: 'measurement', label: 'Measurements' }
] as const;

export function measurementItem(measurement: Measurement, temporary: boolean): InventoryItem {
	return {
		...measurement, id: `measurement-${measurement.id}`, type: 'measurement', measurementId: measurement.id,
		name: measurement.name ?? `Measurement ${measurement.id}`, temporary
	};
}

export function folderOptions(folders: Folder[], parentId?: string, parentPath = ''): { id: string; path: string }[] {
	return folders.filter((folder) => folder.parentId === parentId).flatMap((folder) => {
		const path = parentPath ? `${parentPath} › ${folder.name}` : folder.name;
		return [{ id: folder.id, path }, ...folderOptions(folders, folder.id, path)];
	});
}
