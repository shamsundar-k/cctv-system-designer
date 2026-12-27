import type { Measurement } from './measurements';
import type { MapElement } from './mock-project';
export { folderOptions, type InventoryView } from '#lib/maps/inventory.ts';

export type Folder = { id: string; name: string; parentId?: string };
export type InventoryItem = MapElement | (Omit<Measurement, 'id' | 'name'> & { id: string; name: string; type: 'measurement'; measurementId: number; temporary: boolean });

export function measurementItem(measurement: Measurement, temporary: boolean): InventoryItem {
	return {
		...measurement, id: `measurement-${measurement.id}`, type: 'measurement', measurementId: measurement.id,
		name: measurement.name ?? `Measurement ${measurement.id}`, temporary
	};
}

