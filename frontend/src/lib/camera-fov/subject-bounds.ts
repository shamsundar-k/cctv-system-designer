import { Matrix4, Vector4, type Mesh, type PerspectiveCamera } from 'three';

export type SubjectBounds = { left: number; top: number; width: number; height: number };

const planes = [
	(p: Vector4) => p.w + p.x,
	(p: Vector4) => p.w - p.x,
	(p: Vector4) => p.w + p.y,
	(p: Vector4) => p.w - p.y,
	(p: Vector4) => p.w + p.z,
	(p: Vector4) => p.w - p.z
];

// Clip in homogeneous coordinates, before dividing by depth. This also handles
// subjects crossing the camera's near plane or lying beyond an image corner.
function clipPolygon(vertices: Vector4[], distance: (point: Vector4) => number) {
	const clipped: Vector4[] = [];
	let previous = vertices[vertices.length - 1];
	let previousDistance = distance(previous);
	for (const point of vertices) {
		const nextDistance = distance(point);
		if ((previousDistance < 0) !== (nextDistance < 0)) {
			clipped.push(previous.clone().lerp(point, previousDistance / (previousDistance - nextDistance)));
		}
		if (nextDistance >= 0) clipped.push(point);
		previous = point;
		previousDistance = nextDistance;
	}
	return clipped;
}

export function projectSubjectBounds(mesh: Mesh, camera: PerspectiveCamera): SubjectBounds | null {
	mesh.updateWorldMatrix(true, false);
	const transform = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
		.multiply(mesh.matrixWorld);
	const positions = mesh.geometry.getAttribute('position');
	const indices = mesh.geometry.index;
	const vertices = Array.from({ length: positions.count }, (_, i) =>
		new Vector4(positions.getX(i), positions.getY(i), positions.getZ(i), 1).applyMatrix4(transform));
	let minX = Infinity;
	let minY = Infinity;
	let maxX = -Infinity;
	let maxY = -Infinity;

	function include(p: Vector4) {
		const x = p.x / p.w;
		const y = p.y / p.w;
		minX = Math.min(minX, x);
		maxX = Math.max(maxX, x);
		minY = Math.min(minY, y);
		maxY = Math.max(maxY, y);
	}

	if (planes.some(distance => vertices.every(p => distance(p) < 0))) return null;
	if (vertices.every(p => planes.every(distance => distance(p) >= 0))) {
		vertices.forEach(include);
	} else {
		for (let i = 0; i + 2 < (indices?.count ?? vertices.length); i += 3) {
			let polygon = [0, 1, 2].map(offset => vertices[indices ? indices.getX(i + offset) : i + offset]);
			for (const distance of planes) {
				polygon = clipPolygon(polygon, distance);
				if (!polygon.length) break;
			}
			polygon.forEach(include);
		}
	}

	if (maxX <= minX || maxY <= minY) return null;
	const toFraction = (value: number) => Math.max(0, Math.min(1, (value + 1) / 2));
	const left = toFraction(minX);
	const top = toFraction(-maxY);
	return { left, top, width: toFraction(maxX) - left, height: toFraction(-minY) - top };
}
