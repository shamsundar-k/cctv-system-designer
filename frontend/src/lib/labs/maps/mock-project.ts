export type Coordinates = [longitude: number, latitude: number];

type Element = { id: string; name: string; folderId?: string };

export type Camera = Element & {
	type: 'camera';
	position: Coordinates;
	direction: number;
};

export type Zone = Element & {
	type: 'zone';
	boundary: Coordinates[];
};

export type MapElement = Camera | Zone | (Element & { type: 'line'; points: Coordinates[] });

export const mockProject = {
	name: 'Site security plan',
	center: [77.598, 12.979] as Coordinates,
	zoom: 16,
	elements: [
		{ id: 'camera-1', type: 'camera', name: 'Main entrance', folderId: 'entrance', position: [77.598, 12.9787], direction: 25 },
		{ id: 'camera-2', type: 'camera', name: 'Service entrance', folderId: 'service', position: [77.5968, 12.9797], direction: 145 },
		{ id: 'line-1', type: 'line', name: 'Shared cable route', folderId: 'shared', points: [[77.598, 12.9787], [77.598, 12.97925], [77.5968, 12.9797]] },
		{
			id: 'zone-1',
			type: 'zone',
			name: 'Courtyard',
			folderId: 'entrance',
			boundary: [
				[77.59845, 12.97915],
				[77.5992, 12.97915],
				[77.5992, 12.97965],
				[77.59845, 12.97965],
				[77.59845, 12.97915]
			]
		}
	] satisfies MapElement[]
};
