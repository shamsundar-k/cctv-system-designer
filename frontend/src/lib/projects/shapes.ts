import type { Coordinates, ProjectElement } from './project-design.ts';

export const kinds = ['marker','line','path','polygon','rectangle','circle'] as const;
export type Kind = typeof kinds[number];
export type Shape = ProjectElement & {
	type: Kind;
	points: Coordinates[];
	radius?: number;
};

export function geometryFor(shape: Shape): import('geojson').Geometry {
	const { type, points } = shape;
	if (type === 'circle' || type === 'marker') return { type: 'Point', coordinates: points[0] };
	if (type === 'line' || type === 'path') return { type: 'LineString', coordinates: points };
	let corners = points;
	if (type === 'rectangle') {
		const [[x,y],[u,v]] = points;
		corners = [[x,y],[u,y],[u,v],[x,v]];
	}
	return { type: 'Polygon', coordinates: [[...corners,corners[0]]] };
}

const earth = 6371008.8;
const rad = Math.PI / 180;
export function distance([x,y]: Coordinates, [u,v]: Coordinates) {
	const a = Math.sin((v-y)*rad/2)**2 + Math.cos(y*rad)*Math.cos(v*rad)*Math.sin((u-x)*rad/2)**2;
	return 2*earth*Math.asin(Math.sqrt(Math.min(1,a)));
}

export function circleRing([x,y]: Coordinates, radius: number) {
	const d = radius/earth, lat = y*rad;
	return Array.from({length: 97}, (_, i) => {
		const angle = (i%96)*Math.PI/48;
		const b = Math.asin(Math.sin(lat)*Math.cos(d)+Math.cos(lat)*Math.sin(d)*Math.cos(angle));
		const delta = Math.atan2(Math.sin(angle)*Math.sin(d)*Math.cos(lat),Math.cos(d)-Math.sin(lat)*Math.sin(b));
		return [x+delta/rad,b/rad];
	});
}

export function drawingFeatures(shapes: Shape[], selected: string|null, draft: Coordinates[]): import('geojson').FeatureCollection {
	const features: import('geojson').Feature[] = shapes.map(shape => ({
		type:'Feature',
		properties:{ id:shape.id, color:shape.style?.color ?? '#0284c7', selected: shape.id === selected },
		geometry:shape.type === 'circle'
			? {type:'Polygon',coordinates:[circleRing(shape.points[0],shape.radius!)]}
			: geometryFor(shape)
	}));
	if (draft.length>1) features.push({type:'Feature',properties:{color:'#d97706'},geometry:{type:'LineString',coordinates:draft}});
	for (const point of draft) features.push({type:'Feature',properties:{},geometry:{type:'Point',coordinates:point}});
	return {type:'FeatureCollection',features};
}
