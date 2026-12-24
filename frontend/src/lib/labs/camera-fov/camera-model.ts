import {
	CylinderGeometry, DirectionalLight, Group, HemisphereLight, Matrix4, Mesh,
	MeshPhongMaterial, SphereGeometry, Vector3
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { cameraRays } from './camera-fov';

// The optical centre is the local origin. The lens faces -Z and the hood faces +Y.
export function createCameraModel() {
	const group = new Group();
	const head = new Group();
	head.name = 'Camera housing';
	const shell = new MeshPhongMaterial({ shininess: 25 });
	const trim = new MeshPhongMaterial({ shininess: 14 });
	const metal = new MeshPhongMaterial({ shininess: 40 });
	const glass = new MeshPhongMaterial({ shininess: 95 });
	const band = new MeshPhongMaterial();
	const light = new DirectionalLight(undefined, 1.95);
	light.position.set(4, -5, 8);
	const fill = new HemisphereLight(undefined, undefined, 1.6);
	fill.position.set(0, 0, 1);
	group.add(head, light, fill);

	function barrel(radius: number, depth: number, z: number, material: MeshPhongMaterial) {
		const part = new Mesh(new CylinderGeometry(radius, radius, depth, 32), material);
		part.rotation.x = Math.PI / 2;
		part.position.z = z;
		head.add(part);
		return part;
	}

	const body = new Mesh(new RoundedBoxGeometry(0.82, 0.76, 1.22, 3, 0.18), shell);
	body.position.z = 0.86;
	const hood = new Mesh(new RoundedBoxGeometry(0.94, 0.095, 1.52, 2, 0.045), metal);
	hood.position.set(0, 0.39, 0.7);
	head.add(body, hood);
	barrel(0.37, 0.28, 0.22, trim);
	barrel(0.38, 0.055, 0.22, band);
	barrel(0.26, 0.055, 0.06, metal);
	barrel(0.215, 0.045, 0.026, trim);
	const lens = new Mesh(new SphereGeometry(0.16, 24, 12), glass);
	lens.scale.z = 0.2;
	lens.position.z = 0.032;
	head.add(lens);
	const pivot = barrel(0.145, 0.91, 0.94, trim);
	pivot.name = 'Pole pivot';
	pivot.rotation.set(0, 0, Math.PI / 2);
	pivot.position.y = -0.31;
	const bolt = barrel(0.075, 0.93, pivot.position.z, metal);
	bolt.rotation.copy(pivot.rotation);
	bolt.position.y = pivot.position.y;
	for (const z of [1.12, 1.22, 1.32]) {
		const rib = new Mesh(new RoundedBoxGeometry(0.81, 0.03, 0.04, 1, 0.012), trim);
		rib.position.set(0, 0.44, z);
		head.add(rib);
	}

	const post = new Mesh(new CylinderGeometry(0.065, 0.065, 1, 16), metal);
	const base = new Mesh(new CylinderGeometry(0.14, 0.22, 0.09, 24), trim);
	post.name = 'Mounting pole';
	base.rotation.x = post.rotation.x = Math.PI / 2;
	group.add(post, base);

	return {
		group,
		style(color: (token: string) => string) {
			trim.color.set(color('text-primary'));
			shell.color.set(color('bg-elevated')).lerp(trim.color, 0.22);
			metal.color.set(color('border-strong'));
			glass.color.set(color('info'));
			band.color.set(color('accent'));
			fill.groundColor.set(color('border-default'));
		},
		place(origin: Vector3, rays: ReturnType<typeof cameraRays>, size: number) {
			head.scale.setScalar(size * 0.5);
			head.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(
				rays.right, rays.up, rays.forward.clone().negate()
			));
			// Anchor the pivot on the pole. Only the visual lens moves as the head tilts.
			const offset = pivot.position.clone().multiply(head.scale).applyQuaternion(head.quaternion);
			head.position.copy(origin).sub(offset);
			post.position.z = origin.z / 2;
			post.scale.set(size, origin.z, size);
			base.scale.setScalar(size);
			base.position.z = size * 0.045;
			return head.position.clone();
		}
	};
}
