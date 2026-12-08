import {
	Box3, BoxGeometry, BufferGeometry, CanvasTexture, CircleGeometry, CylinderGeometry, DoubleSide,
	Float32BufferAttribute, GridHelper, Group, Line, LineBasicMaterial, LineDashedMaterial,
	LineSegments, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Scene, Sprite,
	SpriteMaterial, Vector3, WebGLRenderer
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { cameraRays, type CameraFovInput, type CameraFovResult } from './camera-fov';
import { groundGridStep, sampleSettings } from './geometry';

export type FovSceneModel = { optics: CameraFovInput; footprint: CameraFovResult };
export type View = 'orbit' | 'top' | 'side';
const upright = new Vector3(0, 0, 1);
const orbitDirection = new Vector3(1, -0.95, 0.85);

function shape(vertexCount: number, indices?: number[]) {
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(vertexCount * 3), 3));
	if (indices) geometry.setIndex(indices);
	return geometry;
}

function setPoints(geometry: BufferGeometry, points: Vector3[]) {
	const positions = geometry.getAttribute('position');
	points.forEach(({ x, y, z }, index) => positions.setXYZ(index, x, y, z));
	positions.needsUpdate = true;
	geometry.computeBoundingSphere();
}

function axisLabel(text: string) {
	const image = document.createElement('canvas');
	image.width = 128;
	image.height = 64;
	const texture = new CanvasTexture(image);
	const sprite = new Sprite(new SpriteMaterial({ map: texture, depthTest: false }));
	sprite.renderOrder = 4;
	return {
		sprite, texture,
		style(background: string, foreground: string) {
			const context = image.getContext('2d');
			if (!context) return;
			context.clearRect(0, 0, 128, 64);
			context.fillStyle = background;
			context.fillRect(4, 4, 120, 56);
			context.fillStyle = foreground;
			context.font = 'bold 29px system-ui';
			context.textAlign = 'center';
			context.textBaseline = 'middle';
			context.fillText(text, 64, 34);
			texture.needsUpdate = true;
		}
	};
}

export function createFovScene(canvas: HTMLCanvasElement) {
	const context = canvas.getContext('webgl2', { antialias: true, alpha: false });
	if (!context) throw new Error('WebGL 2 is unavailable');
	const renderer = new WebGLRenderer({ canvas, context });
	const scene = new Scene();
	const camera = new PerspectiveCamera(42, 1, 0.01, 2000);
	camera.up.copy(upright);
	camera.position.copy(orbitDirection).multiplyScalar(15);
	const controls = new OrbitControls(camera, canvas);
	controls.enablePan = false;
	controls.maxPolarAngle = Math.PI / 2 - 0.025;

	const ground = new Mesh(new PlaneGeometry(20, 20), new MeshBasicMaterial());
	const grid = new GridHelper(20, 20);
	grid.rotation.x = Math.PI / 2;
	grid.material.vertexColors = false;
	const axes = new LineSegments(shape(4), new LineBasicMaterial());
	const east = axisLabel('X · E');
	const north = axisLabel('Y · N');
	const originLabel = axisLabel('(0, 0)');
	const labels = [east, north, originLabel];
	const originMarker = new Mesh(new CircleGeometry(1, 24), new MeshBasicMaterial());
	scene.add(ground, grid, axes, originMarker, ...labels.map(({ sprite }) => sprite));

	const pole = new Mesh(new CylinderGeometry(1, 1, 1, 12), new MeshBasicMaterial());
	pole.rotation.x = Math.PI / 2;
	const body = new Mesh(new BoxGeometry(1, 0.58, 0.7), new MeshBasicMaterial());
	body.position.z = -0.58;
	const lens = new Mesh(new CylinderGeometry(0.24, 0.27, 0.24, 16), new MeshBasicMaterial());
	lens.rotation.x = Math.PI / 2;
	lens.position.z = -0.12;
	const housing = new Group();
	housing.add(body, lens);

	const faces = new Mesh(shape(5, [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1]),
		new MeshBasicMaterial({ transparent: true, opacity: 0.14, side: DoubleSide, depthWrite: false }));
	const edges = new LineSegments(shape(5, [0, 1, 0, 2, 0, 3, 0, 4, 1, 2, 2, 3, 3, 4, 4, 1]),
		new LineBasicMaterial({ transparent: true, opacity: 0.9 }));
	const footprint = new Mesh(shape(4, [0, 1, 2, 0, 2, 3]),
		new MeshBasicMaterial({ transparent: true, opacity: 0.35, side: DoubleSide, depthWrite: false,
			polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
	const aim = new Line(shape(2), new LineDashedMaterial());
	footprint.renderOrder = 1;
	faces.renderOrder = 2;
	edges.renderOrder = 3;
	const subject = new Group();
	subject.add(pole, housing, faces, edges, footprint, aim);
	scene.add(subject);

	const modelBounds = new Box3();
	const right = new Vector3(1, 0, 0);
	let frameRadius = 12;
	let gridStep = 0;
	let framed = false;
	let frame: number | undefined;
	let width = 0;
	let height = 0;
	let pixelRatio = 0;

	function requestRender() {
		if (frame !== undefined) return;
		frame = requestAnimationFrame(() => {
			frame = undefined;
			if (width > 0 && height > 0) renderer.render(scene, camera);
		});
	}

	function fitDistance() {
		const verticalHalf = camera.fov * Math.PI / 360;
		const horizontalHalf = Math.atan(Math.tan(verticalHalf) * camera.aspect);
		return frameRadius * 1.15 / Math.sin(Math.min(verticalHalf, horizontalHalf));
	}

	function positionView(direction: Vector3, distance: number) {
		controls.minDistance = frameRadius * 0.25;
		controls.maxDistance = fitDistance() * 5;
		camera.position.copy(controls.target).addScaledVector(direction.clone().normalize(), distance);
		camera.near = Math.max(0.001, frameRadius / 1000);
		camera.far = Math.max(1000, controls.maxDistance * 2);
		camera.updateProjectionMatrix();
		controls.update();
		requestRender();
	}

	function setView(view: View) {
		if (view === 'orbit') {
			if (!modelBounds.isEmpty()) {
				modelBounds.getCenter(controls.target);
				frameRadius = Math.max(0.15, modelBounds.getSize(new Vector3()).length() / 2);
			}
			positionView(orbitDirection, fitDistance());
			return;
		}

		const direction = view === 'top' ? new Vector3(0, -0.001, 1)
			: right.clone().addScaledVector(upright, 0.07);
		positionView(direction, controls.getDistance());
	}

	function setGrid(step: number) {
		if (step === gridStep) return;
		gridStep = step;
		ground.scale.setScalar(step);
		ground.position.z = -step / 300;
		grid.scale.setScalar(step);
		grid.position.z = -step / 600;
		setPoints(axes.geometry, [new Vector3(), new Vector3(step * 2, 0, 0), new Vector3(), new Vector3(0, step * 2, 0)]);
		east.sprite.position.set(step * 2.25, 0, step * 0.08);
		north.sprite.position.set(0, step * 2.25, step * 0.08);
		originLabel.sprite.position.set(-step * 0.45, -step * 0.45, step * 0.08);
		originLabel.sprite.scale.set(step * 0.85, step * 0.425, 1);
		originMarker.scale.setScalar(step * 0.06);
		for (const label of [east, north]) label.sprite.scale.set(step * 0.62, step * 0.31, 1);
	}

	function setModel(model: FovSceneModel | null) {
		subject.visible = model !== null;
		if (!model) {
			requestRender();
			return;
		}

		const { optics, footprint: coverage } = model;
		const { heightM, previewLimitM } = optics;
		setGrid(groundGridStep(previewLimitM));
		const rays = cameraRays(optics);
		const origin = new Vector3(0, 0, heightM);
		let corners: Vector3[];
		let aimDistance: number;
		if (coverage.status === 'ok') {
			corners = coverage.vertices.map(({ eastM, northM }) => new Vector3(eastM, northM, 0));
			aimDistance = heightM / -rays.forward.z;
			setPoints(footprint.geometry, corners);
		} else {
			// Use a plane normal to the optical axis, before any corner can hit the ground.
			aimDistance = Math.min(...rays.corners.map(({ direction }) => {
				const groundDistance = direction.z < 0 ? heightM / -direction.z : Infinity;
				return direction.dot(rays.forward) * Math.min(previewLimitM * 0.7, groundDistance * 0.85);
			}));
			corners = rays.corners.map(({ direction }) => origin.clone().addScaledVector(direction, aimDistance / direction.dot(rays.forward)));
		}
		footprint.visible = coverage.status === 'ok';
		setPoints(faces.geometry, [origin, ...corners]);
		setPoints(edges.geometry, [origin, ...corners]);
		setPoints(aim.geometry, [origin, origin.clone().addScaledVector(rays.forward, aimDistance)]);
		aim.computeLineDistances();
		right.copy(rays.right);

		modelBounds.setFromPoints([new Vector3(), origin, ...corners]);
		const markerSize = Math.min(heightM * 0.6, Math.max(0.08, gridStep * 0.42));
		pole.position.z = heightM / 2;
		pole.scale.set(markerSize * 0.09, heightM, markerSize * 0.09);
		housing.position.copy(origin);
		housing.quaternion.setFromUnitVectors(upright, rays.forward);
		housing.scale.setScalar(markerSize);
		aim.material.dashSize = gridStep * 0.2;
		aim.material.gapSize = gridStep * 0.13;

		// Keep the current frame while optics change. The latest bounds are used by Reset view.
		if (!framed) {
			framed = true;
			setView('orbit');
		}
		requestRender();
	}

	function resize() {
		const nextWidth = canvas.clientWidth;
		const nextHeight = canvas.clientHeight;
		const nextRatio = Math.min(window.devicePixelRatio || 1, 2);
		if (nextWidth < 1 || nextHeight < 1 || (width === nextWidth && height === nextHeight && pixelRatio === nextRatio)) return;
		const zoom = framed ? controls.getDistance() / fitDistance() : 1;
		width = nextWidth;
		height = nextHeight;
		pixelRatio = nextRatio;
		camera.aspect = width / height;
		renderer.setPixelRatio(pixelRatio);
		renderer.setSize(width, height, false);
		positionView(camera.position.clone().sub(controls.target), fitDistance() * zoom);
	}

	function applyTheme() {
		const styles = getComputedStyle(canvas);
		const color = (token: string) => styles.getPropertyValue(`--color-${token}`).trim();
		const coverage = color('selected-border');
		const surface = color('bg-surface');
		renderer.setClearColor(color('bg-subtle'));
		ground.material.color.set(surface);
		grid.material.color.set(color('border-default'));
		axes.material.color.set(color('border-strong'));
		originMarker.material.color.set(color('warning'));
		pole.material.color.set(color('border-strong'));
		body.material.color.set(color('text-primary'));
		lens.material.color.set(color('warning'));
		aim.material.color.set(color('warning'));
		for (const material of [faces.material, edges.material, footprint.material]) material.color.set(coverage);
		for (const label of labels) label.style(surface, color('text-primary'));
		requestRender();
	}

	function zoomView(amount: number) {
		const offset = camera.position.clone().sub(controls.target).multiplyScalar(amount);
		camera.position.copy(controls.target).add(offset);
		controls.update();
		requestRender();
	}

	function rotateView(horizontal: number, vertical: number) {
		controls.rotateLeft(horizontal);
		controls.rotateUp(vertical);
		requestRender();
	}

	setGrid(groundGridStep(sampleSettings.previewLimit));
	controls.addEventListener('change', requestRender);
	const dimensions = new ResizeObserver(resize);
	dimensions.observe(canvas);
	window.addEventListener('resize', resize);
	const theme = new MutationObserver(applyTheme);
	theme.observe(document.documentElement, { attributeFilter: ['data-theme'] });
	applyTheme();
	resize();

	return {
		setModel, setView, zoomView, rotateView, requestRender,
		dispose() {
			dimensions.disconnect();
			theme.disconnect();
			window.removeEventListener('resize', resize);
			controls.removeEventListener('change', requestRender);
			controls.dispose();
			if (frame !== undefined) cancelAnimationFrame(frame);
			scene.traverse((object) => {
				if (object instanceof Mesh || object instanceof Line) {
					object.geometry.dispose();
					object.material.dispose();
				}
			});
			for (const label of labels) {
				label.texture.dispose();
				label.sprite.material.dispose();
			}
			renderer.dispose();
			renderer.forceContextLoss();
		}
	};
}
