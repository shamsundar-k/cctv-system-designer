import { BoxGeometry, Mesh, MeshLambertMaterial, type Vector3 } from 'three';
import { cameraViewLayer } from './camera-view.ts';

export const minimumWallDimension = 0.01;
export type WallDimension = 'length' | 'height' | 'thickness';
export const wallDimensionAxis = { length: 'x', height: 'z', thickness: 'y' } as const;

export function createWallModel() {
	const geometry = new BoxGeometry(1, 1, 1).translate(0, 0, 0.5);
	const material = new MeshLambertMaterial({ color: 0x98938a });
	return {
		place(start: Vector3, end: Vector3) {
			const wall = new Mesh(geometry, material);
			wall.layers.enable(cameraViewLayer);
			wall.position.copy(start).lerp(end, 0.5);
			wall.scale.set(start.distanceTo(end), 0.2, 2.5);
			wall.rotation.z = Math.atan2(end.y - start.y, end.x - start.x);
			return wall;
		},
		dispose() {
			geometry.dispose();
			material.dispose();
		}
	};
}
