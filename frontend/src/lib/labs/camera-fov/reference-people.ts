import { cameraViewLayer } from './camera-view.ts';
import {
	BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshLambertMaterial
} from 'three';

// Horizontal elliptical sections in metres. The figure faces local +Y.
type Section = [height: number, x: number, y: number, radiusX: number, radiusY: number];

function standingPerson() {
	const positions: number[] = [];
	const colors: number[] = [];
	const indices: number[] = [];
	const segments = 12;
	const skin = new Color(0xc3845c);
	const shirt = new Color(0x286cc9);
	const trousers = new Color(0x384558);
	const shoes = new Color(0x252a33);
	const hair = new Color(0x342722);

	function part(color: Color, sections: Section[]) {
		const start = positions.length / 3;
		for (const [z, x, y, rx, ry] of sections) {
			const base = positions.length / 3;
			for (let i = 0; i < segments; i++) {
				const angle = 2 * Math.PI * i / segments;
				positions.push(x + rx * Math.cos(angle), y + ry * Math.sin(angle), z);
				colors.push(color.r, color.g, color.b);
				const a = base + i;
				const b = base + (i + 1) % segments;
				if (base !== start) indices.push(a - segments, b - segments, a, a, b - segments, b);
			}
		}
		const end = positions.length / 3 - segments;
		for (let i = 1; i < segments - 1; i++) {
			indices.push(start, start + i + 1, start + i, end, end + i, end + i + 1);
		}
	}

	for (const side of [-1, 1]) {
		part(shoes, [
			[0, side * .124, .052, .061, .133], [.047, side * .124, .052, .064, .135],
			[.085, side * .124, .02, .058, .098], [.11, side * .124, 0, .045, .06]
		]);
		part(trousers, [
			[.073, side * .124, 0, .054, .07], [.28, side * .115, -.01, .068, .081],
			[.5, side * .105, .01, .062, .074], [.73, side * .095, 0, .085, .1],
			[.85, side * .086, 0, .091, .115], [.94, side * .08, 0, .08, .11]
		]);
		part(skin, [
			[.735, side * .258, .058, .012, .018], [.77, side * .258, .056, .032, .045],
			[.855, side * .259, .044, .035, .05], [.91, side * .258, .03, .027, .038],
			[1.06, side * .25, .002, .044, .055], [1.13, side * .246, 0, .041, .047],
			[1.28, side * .222, 0, .052, .063]
		]);
		part(shirt, [
			[1.196, side * .234, 0, .063, .074], [1.325, side * .211, 0, .068, .087],
			[1.398, side * .186, 0, .052, .064], [1.423, side * .166, 0, .016, .023]
		]);
	}
	part(shirt, [
		[.89, 0, 0, .185, .125], [1.045, 0, 0, .168, .116], [1.27, 0, .012, .198, .129],
		[1.389, 0, 0, .215, .11], [1.433, 0, 0, .115, .086], [1.446, 0, 0, .061, .062]
	]);
	part(skin, [
		[1.41, 0, 0, .063, .063], [1.5, 0, .005, .058, .059], [1.505, 0, .036, .052, .069],
		[1.56, 0, .019, .082, .094], [1.63, 0, .005, .084, .099], [1.676, 0, 0, .063, .074]
	]);
	part(skin, [[1.55, 0, .106, .019, .008], [1.566, 0, .116, .016, .016], [1.603, 0, .104, .007, .004]]);
	part(hair, [
		[1.535, 0, -.046, .074, .061], [1.616, 0, -.009, .093, .103],
		[1.645, 0, .002, .092, .111], [1.681, 0, 0, .071, .084], [1.7, 0, 0, .022, .028]
	]);

	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
	geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
	geometry.setIndex(indices);
	geometry.computeVertexNormals();
	return geometry;
}

// Share geometry and clothing across placements while keeping each pose independent.
export function createPersonModel() {
	const geometry = standingPerson();
	const material = new MeshLambertMaterial({ vertexColors: true });
	return {
		place(east: number, north: number) {
			const person = new Mesh(geometry, material);
			person.layers.enable(cameraViewLayer);
			person.name = 'Reference person';
			person.position.set(east, north, 0);
			person.rotation.z = Math.atan2(east, -north);
			return person;
		},
		dispose() {
			geometry.dispose();
			material.dispose();
		}
	};
}
