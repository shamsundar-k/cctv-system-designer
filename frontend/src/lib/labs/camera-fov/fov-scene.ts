import {
	Box3, BufferGeometry, CircleGeometry, DoubleSide,
	Float32BufferAttribute, GridHelper, Line, LineBasicMaterial, LineDashedMaterial,
	LineSegments, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Scene,
	Vector3, WebGLRenderer
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createCameraModel } from './camera-model';
import { createPeopleEditor, type EditorState } from './people-editor';
import { cameraRays } from './camera-fov';
import { groundGridStep, sameFraming, type Coverage } from './geometry';

import { groundMeasure } from './ground-measure';
import { defaultLayers, type Layers } from './layers';
import { drawOverlay } from './scene-overlay';

export type View = 'orbit' | 'top';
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

export function createFovScene(canvas: HTMLCanvasElement, overlay: HTMLCanvasElement, updateEditor: (state: EditorState) => void) {
	const ink = overlay.getContext('2d');
	if (!ink) throw new Error('Canvas overlay is unavailable');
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
	const measure = groundMeasure(canvas, camera, requestRender);
	let layers = defaultLayers;
	let current: Coverage | undefined;
	const editor = createPeopleEditor(canvas, camera, measure, requestRender);
	scene.add(editor.group);
	const originMarker = new Mesh(new CircleGeometry(1, 24), new MeshBasicMaterial());
	scene.add(ground, grid, originMarker);

	const device = createCameraModel();
	function plane(indices: number[], opacity: number) {
		const mesh = new Mesh(shape(5, indices), new MeshBasicMaterial({
			transparent: true, opacity, side: DoubleSide, depthWrite: false
		}));
		mesh.renderOrder = 2;
		return mesh;
	}
	function outline(indices: number[]) {
		const lines = new LineSegments(shape(5, indices), new LineBasicMaterial({
			transparent: true, opacity: 0.95, depthWrite: false
		}));
		lines.renderOrder = 3;
		return lines;
	}
	// Vertices are lens, far left, far right, near right, near left.
	const upper = plane([0, 1, 2], 0.2);
	const lower = plane([0, 3, 4], 0.38);
	const sides = plane([0, 2, 3, 0, 4, 1], 0.065);
	const upperEdges = outline([0, 1, 1, 2, 2, 0]);
	const lowerEdges = outline([0, 3, 3, 4, 4, 0]);
	const groundEdges = outline([1, 4, 2, 3]);
	const frustum = [upper, lower, sides, upperEdges, lowerEdges, groundEdges];
	const footprint = new Mesh(shape(4, [0, 1, 2, 0, 2, 3]),
		new MeshBasicMaterial({ transparent: true, opacity: 0.29, side: DoubleSide, depthWrite: false,
			polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
	const aim = new Line(shape(2), new LineDashedMaterial({ transparent: true, depthWrite: false }));
	footprint.renderOrder = 1;
	aim.renderOrder = 4;
	scene.add(device.group, ...frustum, footprint, aim);

	const modelBounds = new Box3();
	let frameRadius = 12;
	let gridStep = 0;
	let reference: Coverage | undefined;
	let preset: View | null = 'orbit';
	let frame: number | undefined;
	let width = 0;
	let height = 0;
	let pixelRatio = 0;

	function requestRender() {
		if (frame !== undefined) return;
		frame = requestAnimationFrame(() => {
			frame = undefined;
			if (width > 0 && height > 0) {
				// Keep the footprint easy to read when looking straight down.
				const elevation = Math.sin(controls.getPolarAngle());
				upper.material.opacity = 0.04 + 0.18 * elevation;
				lower.material.opacity = 0.18 + 0.22 * elevation;
				renderer.render(scene, camera);
				updateEditor(editor.state());
				if (current && ink) {
					drawOverlay(ink, camera, width, height, controls.getAzimuthalAngle(),
						current, layers, measure.point);
				}
			}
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
		preset = view;
		fitView();
	}

	function fitView() {
		if (!reference) return;
		const direction = preset === 'orbit' ? orbitDirection : preset === 'top'
			? new Vector3(0, -0.001, 1) : camera.position.clone().sub(controls.target);
		modelBounds.setFromPoints([new Vector3(), new Vector3(0, 0, reference.optics.heightM),
			...reference.footprint.vertices.map(({ eastM, northM }) => new Vector3(eastM, northM, 0))
		]);
		modelBounds.getCenter(controls.target);
		frameRadius = Math.max(0.15, modelBounds.getSize(new Vector3()).length() / 2);
		positionView(direction, fitDistance());
	}

	function setGrid(step: number) {
		if (step === gridStep) return;
		gridStep = step;
		ground.scale.setScalar(step);
		ground.position.z = -step / 300;
		grid.scale.setScalar(step);
		grid.position.z = -step / 600;
		originMarker.scale.setScalar(step * 0.06);
	}

	function setLayers(next: Layers) {
		layers = next;
		aim.visible = next.axis;
		measure.enable(next.measure);
		requestRender();
	}

	function setModel(model: Coverage, framing: Coverage) {
		current = model;
		const { optics, footprint: coverage } = model;
		const { heightM } = optics;
		setGrid(groundGridStep(framing.reach));
		const rays = cameraRays(optics);
		const origin = new Vector3(0, 0, heightM);
		const corners = coverage.vertices.map(({ eastM, northM }) => new Vector3(eastM, northM, 0));
		const aimDistance = heightM / -rays.forward.z;
		setPoints(footprint.geometry, corners);
		// The pole remains the survey origin for every ground point.
		const lens = device.place(origin, rays, Math.min(heightM * 0.3, gridStep * 0.29));
		const vertices = [lens, ...corners];
		for (const part of frustum) setPoints(part.geometry, vertices);
		setPoints(aim.geometry, [lens, origin.clone().addScaledVector(rays.forward, aimDistance)]);
		aim.computeLineDistances();

		aim.material.dashSize = gridStep * 0.2;
		aim.material.gapSize = gridStep * 0.13;

		const preserveView = sameFraming(reference, framing);
		reference = framing;
		if (preserveView) {
			requestRender();
			return;
		}
		measure.setLimit(gridStep * 10);
		fitView();
	}

	function resize() {
		const nextWidth = canvas.clientWidth;
		const nextHeight = canvas.clientHeight;
		const nextRatio = Math.min(window.devicePixelRatio || 1, 2);
		if (nextWidth < 1 || nextHeight < 1 || (width === nextWidth && height === nextHeight && pixelRatio === nextRatio)) return;
		const zoom = controls.getDistance() / fitDistance();
		width = nextWidth;
		height = nextHeight;
		pixelRatio = nextRatio;
		camera.aspect = width / height;
		renderer.setPixelRatio(pixelRatio);
		renderer.setSize(width, height, false);
		overlay.width = canvas.width;
		overlay.height = canvas.height;
		ink?.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
		positionView(camera.position.clone().sub(controls.target), fitDistance() * zoom);
	}

	function applyTheme() {
		const styles = getComputedStyle(canvas);
		const color = (token: string) => styles.getPropertyValue(`--color-${token}`).trim();
		const surface = color('bg-surface');
		renderer.setClearColor(color('bg-subtle'));
		ground.material.color.set(surface);
		grid.material.color.set(color('border-default'));
		originMarker.material.color.set(color('warning'));
		device.style(color);
		aim.material.color.set(color('text-primary'));
		for (const part of [upper, upperEdges]) part.material.color.set(color('info'));
		for (const part of [lower, lowerEdges]) part.material.color.set(color('warning'));
		for (const part of [footprint, groundEdges]) part.material.color.set(color('success'));
		sides.material.color.set(color('text-secondary'));
		requestRender();
	}

	function zoomView(amount: number) {
		const offset = camera.position.clone().sub(controls.target).multiplyScalar(amount);
		camera.position.copy(controls.target).add(offset);
		controls.update();
		requestRender();
	}

	function rotateView(horizontal: number, vertical: number) {
		preset = null;
		controls.rotateLeft(horizontal);
		controls.rotateUp(vertical);
		requestRender();
	}

	controls.addEventListener('start', () => { preset = null; });
	controls.addEventListener('change', requestRender);
	const dimensions = new ResizeObserver(resize);
	dimensions.observe(canvas);
	window.addEventListener('resize', resize);
	const theme = new MutationObserver(applyTheme);
	theme.observe(document.documentElement, { attributeFilter: ['data-theme'] });
	applyTheme();
	setLayers(defaultLayers);
	resize();

	return {
		editor,
		movePlacement: measure.move, confirmPlacement: measure.confirm,
		setModel, setLayers, setView, zoomView, rotateView, requestRender,
		dispose() {
			dimensions.disconnect();
			theme.disconnect();
			window.removeEventListener('resize', resize);
			controls.removeEventListener('change', requestRender);
			controls.dispose();
			if (frame !== undefined) cancelAnimationFrame(frame);
			editor.dispose();
			scene.traverse((object) => {
				if (object instanceof Mesh || object instanceof Line) {
					object.geometry.dispose();
					object.material.dispose();
				}
			});
			measure.dispose();
			renderer.dispose();
			renderer.forceContextLoss();
		}
	};
}
