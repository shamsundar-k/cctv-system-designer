export type InventoryView = 'types' | 'folders';

export const elementTypes = [
	{ type: 'camera', label: 'Cameras' },
	{ type: 'marker', label: 'Markers' },
	{ type: 'path', label: 'Paths' },
	{ type: 'polygon', label: 'Polygons' },
	{ type: 'rectangle', label: 'Rectangles' },
	{ type: 'circle', label: 'Circles' },
	{ type: 'line', label: 'Lines' },
	{ type: 'zone', label: 'Polygons' },
	{ type: 'measurement', label: 'Measurements' }
] as const;

export type InventoryElementType = (typeof elementTypes)[number]['type'];
export type InventoryElement = { id: string; name: string; type: InventoryElementType; folderId?: string | null };
export type InventoryFolder = { style?: {color?:string} | null; id: string; name: string; parentId?: string | null };

export function folderOptions(folders: InventoryFolder[], parentId?: string, parentPath = ''): { id: string; path: string }[] {
	return folders.filter(folder => (folder.parentId ?? undefined) === parentId).flatMap(folder => {
		const path = parentPath ? `${parentPath} › ${folder.name}` : folder.name;
		return [{ id: folder.id, path }, ...folderOptions(folders, folder.id, path)];
	});
}

export function filterInventoryItems<Item extends InventoryElement>(items: Item[], search: string, types: readonly InventoryElementType[]) {
	const query = search.trim().toLowerCase();
	return items.filter(item => (!types.length || types.includes(item.type)) && item.name.toLowerCase().includes(query));
}

export function matchingInventoryFolders<Folder extends InventoryFolder>(folders: Folder[], items: InventoryElement[]) {
	const byId = new Map(folders.map(folder => [folder.id, folder]));
	const matches = new Set<string>();
	for (const item of items) {
		let folderId = item.folderId;
		while (folderId && !matches.has(folderId)) {
			matches.add(folderId);
			folderId = byId.get(folderId)?.parentId;
		}
	}
	return folders.filter(folder => matches.has(folder.id));
}
