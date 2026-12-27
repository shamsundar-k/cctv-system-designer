import {
	Box3, BufferGeometry, CanvasTexture, CircleGeometry, Color, DoubleSide,
	Float32BufferAttribute, GridHelper, Line, LineBasicMaterial, LineDashedMaterial,
	LineSegments, Mesh, MeshBasicMaterial, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Scene,
	Light, RepeatWrapping, SRGBColorSpace, Vector3, WebGLRenderer
} from 'three';
import { fitDrawing, targetExtensionFactor } from './drawing-view';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createCameraModel } from './camera-model';
import { cameraViewLayer, configureCameraView } from './camera-view';
import { createPeopleEditor, type EditorState } from './people-editor';
import { cameraRays } from './camera-fov';
import { groundGridStep, nearBlindArea, sameFraming, type Coverage } from './geometry';

import { groundMeasure } from './ground-measure';
import { defaultLayers, type Layers } from './layers';
import { drawOverlay } from './scene-overlay';
import { projectSubjectBounds, type SubjectBounds } from './subject-bounds';
import { doriLevels, hasDoriBand, type DoriLevelName, type DoriZone } from './dori';

export type View = 'orbit' | 'top' | 'side';
const upright = new Vector3(0, 0, 1);
const orbitDirection = new Vector3(1, -1.4, 0.75);

// Two 1.5 m slabs across. Keep the pattern anchored at the mount as the grid resizes.
const floorRepeatM = 3;

function createFloorTexture() {
	const tile = document.createElement('canvas');
	tile.width = tile.height = 256;
	const ctx = tile.getContext('2d')!;
	const texture = new CanvasTexture(tile);
	texture.colorSpace = SRGBColorSpace;
	texture.wrapS = texture.wrapT = RepeatWrapping;
	texture.center.set(0.5, 0.5);
	texture.anisotropy = 4;
	return {
		texture,
		paint(color: (name: string) => string) {
			ctx.fillStyle = color('bg-surface');
			ctx.fillRect(0, 0, 256, 256);
			ctx.fillStyle = color('border-default');
			for (let y = 0; y < 2; y++) {
				for (let x = 0; x < 2; x++) {
					ctx.globalAlpha = x === y ? 0.26 : 0.12;
					ctx.fillRect(x * 128, y * 128, 128, 128);
					ctx.globalAlpha = 0.85;
					ctx.strokeStyle = color('border-default');
					ctx.lineWidth = 2;
					ctx.strokeRect(x * 128, y * 128, 128, 128);
				}
			}
			ctx.globalAlpha = 1;
			texture.needsUpdate = true;
		}
	};
}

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

export function createFovScene(canvas: HTMLCanvasElement, overlay: HTMLCanvasElement,
	updateEditor: (state: EditorState, subjectBounds: SubjectBounds | null) => void) {
	const ink = overlay.getContext('2d');
	if (!ink) throw new Error('Canvas overlay is unavailable');
	const context = canvas.getContext('webgl2', { antialias: true, alpha: false });
	if (!context) throw new Error('WebGL 2 is unavailable');
	const renderer = new WebGLRenderer({ canvas, context });
	const scene = new Scene();
	const installed = new PerspectiveCamera();
	installed.layers.set(cameraViewLayer);
	let preview: CanvasRenderingContext2D | null = null;
	const camera = new PerspectiveCamera(42, 1, 0.01, 2000);
	camera.up.copy(upright);
	camera.position.copy(orbitDirection).multiplyScalar(15);
	const controls = new OrbitControls(camera, canvas);
	controls.enablePan = false;
	controls.maxPolarAngle = Math.PI / 2 - 0.025;

	const floor = createFloorTexture();
	const ground = new Mesh(new PlaneGeometry(20, 20), new MeshBasicMaterial({ map: floor.texture }));
	// The installed camera can see past the planning grid. Continue the same
	// floor pattern to the horizon using a separate repeat scale for this view.
	const previewFloor = floor.texture.clone();
	const distantGround = new Mesh(new PlaneGeometry(2, 2), new MeshBasicMaterial({ map: previewFloor, depthWrite: false }));
	const sky = new Color();
	distantGround.layers.set(cameraViewLayer);
	distantGround.renderOrder = -1;
	distantGround.visible = false;
	const grid = new GridHelper(20, 20);
	grid.rotation.x = Math.PI / 2;
	grid.material.vertexColors = false;
	const measure = groundMeasure(canvas, camera, requestRender);
	let layers = defaultLayers;
	let current: Coverage | undefined;
	const editor = createPeopleEditor(canvas, camera, measure, requestRender);
	scene.add(editor.group);
	const originMarker = new Mesh(new CircleGeometry(1, 24), new MeshBasicMaterial());
	scene.add(ground, distantGround, grid, originMarker);

	const device = createCameraModel();
	ground.layers.enable(cameraViewLayer);
	device.group.traverse(object => {
		if (object instanceof Light) object.layers.enable(cameraViewLayer);
	});
	function plane(indices: number[], opacity: number, vertexCount = 5) {
		const mesh = new Mesh(shape(vertexCount, indices), new MeshBasicMaterial({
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
	// At an elevated target each side also includes its far ground corner.
	// Split along the original target-to-near diagonal to keep both halves aligned.
	const sides = plane([0, 2, 3, 2, 6, 3, 0, 4, 1, 1, 4, 5], 0.065, 7);
	const upperEdges = outline([0, 1, 1, 2, 2, 0]);
	const lowerEdges = outline([0, 3, 3, 4, 4, 0]);
	const groundEdges = outline([1, 4, 2, 3]);
	const frustum = [upper, lower, upperEdges, lowerEdges];
	const footprint = new Mesh(shape(4, [0, 1, 2, 0, 2, 3]),
		new MeshBasicMaterial({ transparent: true, opacity: 0.29, side: DoubleSide, depthWrite: false,
			polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
	const blindArea = new Mesh(shape(4, [0, 1, 2, 0, 2, 3]),
		new MeshBasicMaterial({ transparent: true, opacity: 0.15, side: DoubleSide, depthWrite: false,
			polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
	const blindEdge = new Line(shape(5), new LineDashedMaterial({ transparent: true, opacity: 0.8, depthWrite: false }));
	blindArea.visible = blindEdge.visible = false;
	blindArea.renderOrder = 1;
	blindEdge.renderOrder = 4;
	const aim = new Line(shape(2), new LineDashedMaterial({ transparent: true, depthWrite: false }));
	const targetGuide = new Line(shape(2), new LineBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false }));
	const targetExtension = new Line(shape(2), new LineDashedMaterial({ transparent: true, opacity: 0.9, depthWrite: false }));
	const solidTargetExtension = new Line(shape(2), new LineBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false }));
	targetGuide.visible = targetExtension.visible = solidTargetExtension.visible = false;
	targetGuide.renderOrder = targetExtension.renderOrder = solidTargetExtension.renderOrder = 4;
	const doriBands = doriLevels.map(() => {
		const band = new Mesh(shape(4, [0, 1, 2, 0, 2, 3]), new MeshBasicMaterial({
			transparent: true, opacity: 0.38, side: DoubleSide, depthWrite: false,
			polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
		}));
		band.renderOrder = 1;
		band.visible = false;
		return band;
	});
	let highlightedDori: DoriLevelName | null = null;
	let recordingWidth: number | null = null;
	footprint.renderOrder = 1;
	aim.renderOrder = 4;
	scene.add(device.group, ...frustum, sides, groundEdges, footprint, blindArea, blindEdge, ...doriBands, aim, targetGuide, targetExtension, solidTargetExtension);

	const modelBounds = new Box3();
	let frameRadius = 12;
	let gridStep = 0;
	let reference: Coverage | undefined;
	let view: View = 'orbit';
	let customOrbit = false;
	const drawing = new OrthographicCamera();
	const drawingOffset = new Vector3();
	let distances: DoriZone[] = [];
	let frame: number | undefined;
	let width = 0;
	let height = 0;
	let pixelRatio = 0;

	function setPreview(target: HTMLCanvasElement | undefined) {
		if (preview) dimensions.unobserve(preview.canvas);
		preview = target?.getContext('2d') ?? null;
		if (preview) dimensions.observe(preview.canvas);
		requestRender();
	}

	// Reuse the WebGL context before drawing the designer's view over it.
	function drawPreview(ctx: CanvasRenderingContext2D) {
		const target = ctx.canvas;
		const scale = Math.min(1, width / target.clientWidth, height / target.clientHeight);
		const w = target.clientWidth * scale;
		const h = target.clientHeight * scale;
		if (!w || !h) return;
		renderer.setViewport(0, 0, w, h);
		renderer.setScissor(0, 0, w, h);
		renderer.setScissorTest(true);
		if (distantGround.visible) scene.background = sky;
		renderer.render(scene, installed);
		scene.background = null;
		renderer.setScissorTest(false);
		renderer.setViewport(0, 0, width, height);
		const pixelsX = Math.round(w * pixelRatio);
		const pixelsY = Math.round(h * pixelRatio);
		if (target.width !== pixelsX) target.width = pixelsX;
		if (target.height !== pixelsY) target.height = pixelsY;
		ctx.drawImage(canvas, 0, canvas.height - pixelsY, pixelsX, pixelsY, 0, 0, pixelsX, pixelsY);
	}

	function requestRender() {
		if (frame !== undefined) return;
		frame = requestAnimationFrame(() => {
			frame = undefined;
			if (width > 0 && height > 0) {
				// Keep the footprint easy to read when looking straight down.
				const elevation = Math.sin(controls.getPolarAngle());
				upper.material.opacity = 0.04 + 0.18 * elevation;
				lower.material.opacity = 0.18 + 0.22 * elevation;
				if (current && preview) drawPreview(preview);
				const active = view === 'orbit' ? camera : drawing;
				renderer.render(scene, active);
				const subject = editor.selectedPerson;
				updateEditor(editor.state(), current && preview && subject ? projectSubjectBounds(subject, installed) : null);
				if (current && ink) {
					drawOverlay(ink, active, width, height, view === 'top' ? 0 : controls.getAzimuthalAngle(),
						view, distances, subject?.position,
						current, layers, measure.point, editor.wallStart, layers.measure && !measure.picking ? recordingWidth : null);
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

	function setView(next: View) {
		view = next;
		customOrbit = false;
		controls.enabled = view === 'orbit';
		const active = controls.enabled ? camera : drawing;
		measure.clear();
		measure.setCamera(active);
		editor.setCamera(active);
		drawing.zoom = 1;
		drawingOffset.set(0, 0, 0);

		fitView();
	}

	function fitView() {
		if (!reference) return;
		if (view !== 'orbit') {
			fitDrawing(drawing, view, reference, width, height);
			drawing.position.add(drawingOffset);
			drawing.updateMatrixWorld();
			requestRender();
			return;
		}
		const direction = customOrbit ? camera.position.clone().sub(controls.target) : orbitDirection;
		const { target, optics } = reference;
		const span = cameraRays(optics).right;
		const points = [new Vector3(), new Vector3(0, 0, optics.heightM),
			...[-1, 1].map(sign => new Vector3(target.eastM, target.northM, target.heightM)
				.addScaledVector(span, sign * target.widthM / 2)),
			...reference.footprint.vertices.map(({ eastM, northM }) => new Vector3(eastM, northM, 0))
		];
		const extension = targetExtensionFactor(reference);
		if (extension > 0) points.push(new Vector3(target.eastM * (1 + extension), target.northM * (1 + extension),
			Math.max(0, target.heightM + extension * (target.heightM - optics.heightM))));
		modelBounds.setFromPoints(points);
		modelBounds.getCenter(controls.target);
		frameRadius = Math.max(0.15, modelBounds.getSize(new Vector3()).length() / 2);
		// Fit the actual projected corners instead of a bounding sphere on wide displays.
		const back = direction.clone().normalize();
		const right = upright.clone().cross(back).normalize();
		const up = back.clone().cross(right);
		const slope = Math.tan(camera.fov * Math.PI / 360) * 0.79;
		const distance = Math.max(...points.map(point => {
			const delta = point.clone().sub(controls.target);
			return delta.dot(back) + Math.max(Math.abs(delta.dot(right)) / camera.aspect, Math.abs(delta.dot(up))) / slope;
		}));
		positionView(direction, distance);
	}

	function setGrid(step: number) {
		if (step === gridStep) return;
		gridStep = step;
		ground.scale.setScalar(step);
		floor.texture.repeat.setScalar(20 * step / floorRepeatM);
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

	function setDori(model: Coverage | null, zones: DoriZone[]) {
		distances = zones;
		footprint.material.opacity = zones.length ? 0.09 : 0.29;
		const corners = model?.footprint.vertices.map(({ eastM, northM }) => new Vector3(eastM, northM, 0));
		doriBands.forEach((band, index) => {
			const zone = zones[index];
			band.visible = false;
			if (!corners || !zone || !hasDoriBand(zone)) return;
			const [farLeft, farRight, nearRight, nearLeft] = corners;
			setPoints(band.geometry, [
				nearLeft.clone().lerp(farLeft, zone.end),
				nearRight.clone().lerp(farRight, zone.end),
				nearRight.clone().lerp(farRight, zone.start),
				nearLeft.clone().lerp(farLeft, zone.start)
			]);
			band.visible = true;
		});
		highlightDori(highlightedDori);
	}

	function setRecordingWidth(pixels: number | null) {
		recordingWidth = pixels;
		requestRender();
	}

	function highlightDori(level: DoriLevelName | null) {
		highlightedDori = level;
		const focus = doriLevels.findIndex((item, index) => item.name === level && doriBands[index].visible);
		doriBands.forEach((band, index) => {
			band.material.opacity = focus < 0 ? 0.38 : index === focus ? 0.76 : 0.13;
		});
		requestRender();
	}

	function setModel(model: Coverage, framing: Coverage) {
		current = model;
		const { optics, footprint: coverage } = model;
		const { heightM } = optics;
		setGrid(groundGridStep(framing.reach));
		configureCameraView(installed, optics, gridStep * 10);
		distantGround.visible = model.target.heightM > 0;
		if (distantGround.visible) {
			const radius = Math.max(gridStep * 10, heightM) * 1000;
			distantGround.scale.setScalar(radius);
			distantGround.position.z = ground.position.z;
			previewFloor.repeat.setScalar(2 * radius / floorRepeatM);
			installed.far = radius * 2;
			installed.updateProjectionMatrix();
		}
		const rays = cameraRays(optics);
		const origin = new Vector3(0, 0, heightM);
		const corners = coverage.vertices.map(({ eastM, northM }) => new Vector3(eastM, northM, 0));
		const { eastM, northM, heightM: targetHeight, widthM } = model.target;
		const target = new Vector3(eastM, northM, targetHeight);
		const targetVector = target.clone().sub(origin);
		const targetDepth = targetVector.dot(rays.forward);
		const targetGround = new Vector3(eastM, northM, 0);
		footprint.visible = groundEdges.visible = model.groundVisible;
		setPoints(footprint.geometry, corners);
		const blindCorners = nearBlindArea(model);
		blindArea.visible = blindEdge.visible = !!blindCorners;
		if (blindCorners) {
			const points = blindCorners.map(({ eastM, northM }) => new Vector3(eastM, northM, 0));
			setPoints(blindArea.geometry, points);
			setPoints(blindEdge.geometry, [...points, points[0]]);
			const dash = Math.min(gridStep * 0.2, model.near / 4);
			blindEdge.material.dashSize = dash;
			blindEdge.material.gapSize = dash * 0.65;
			blindEdge.computeLineDistances();
		}
		// The pole remains the survey origin for every ground point.
		const lens = device.place(origin, rays, Math.min(heightM * 0.3, gridStep * 0.29));
		const targetLeft = target.clone().addScaledVector(rays.right, -widthM / 2);
		const targetRight = target.clone().addScaledVector(rays.right, widthM / 2);
		const bottom = model.groundVisible ? corners.slice(2) : rays.corners.slice(2).map(({ direction }) =>
			origin.clone().addScaledVector(direction, targetDepth / direction.dot(rays.forward)));
		const vertices = [lens, targetLeft, targetRight, ...bottom];
		for (const part of frustum) setPoints(part.geometry, vertices);
		const extendSides = model.groundVisible && targetHeight > 0;
		setPoints(sides.geometry, [...vertices,
			extendSides ? corners[0] : targetLeft, extendSides ? corners[1] : targetRight]);
		if (model.groundVisible) setPoints(groundEdges.geometry, [lens, ...corners]);
		const axisGroundDistance = rays.forward.z < 0 ? heightM / -rays.forward.z : Infinity;
		const aimDistance = targetHeight > 0 ? Math.min(axisGroundDistance, targetDepth) : axisGroundDistance;
		setPoints(aim.geometry, [lens, origin.clone().addScaledVector(rays.forward, aimDistance)]);
		aim.computeLineDistances();
		targetGuide.visible = targetHeight > 0;
		if (targetGuide.visible) setPoints(targetGuide.geometry, [target, targetGround]);
		const extension = targetExtensionFactor(model);
		targetExtension.visible = extension > 0 && !model.topRayHitsGround;
		solidTargetExtension.visible = extension > 0 && model.topRayHitsGround;
		if (extension > 0) {
			const end = target.clone().addScaledVector(targetVector, extension);
			end.z = model.topRayHitsGround ? 0 : Math.max(0, end.z);
			if (solidTargetExtension.visible) {
				setPoints(solidTargetExtension.geometry, [target, end]);
			} else {
				setPoints(targetExtension.geometry, [target, end]);
				const dash = target.distanceTo(end) / 12;
				targetExtension.material.dashSize = dash;
				targetExtension.material.gapSize = dash * 0.6;
				targetExtension.computeLineDistances();
			}
		}

		aim.material.dashSize = gridStep * 0.2;
		aim.material.gapSize = gridStep * 0.13;

		const preserveView = sameFraming(reference, framing)
			&& reference?.optics.bearingDeg === framing.optics.bearingDeg
			&& reference.target.heightM === framing.target.heightM;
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
		if (controls.enabled && customOrbit) positionView(camera.position.clone().sub(controls.target), fitDistance() * zoom);
		else fitView();
	}

	function applyTheme() {
		const styles = getComputedStyle(canvas);
		const color = (token: string) => styles.getPropertyValue(`--color-${token}`).trim();
		renderer.setClearColor(color('bg-subtle'));
		sky.set(color('info-bg')).lerp(new Color(color('info')), 0.36);
		floor.paint(color);
		previewFloor.needsUpdate = true;
		grid.material.color.set(color('border-default'));
		originMarker.material.color.set(color('warning'));
		device.style(color);
		aim.material.color.set(color('text-primary'));
		for (const part of [upper, upperEdges, targetExtension, solidTargetExtension]) part.material.color.set(color('info'));
		for (const part of [lower, lowerEdges]) part.material.color.set(color('warning'));
		for (const part of [footprint, groundEdges]) part.material.color.set(color('success'));
		for (const part of [blindArea, blindEdge]) part.material.color.set(color('error'));
		targetGuide.material.color.set(color('selected-border'));
		doriBands.forEach((band, index) => band.material.color.set(color(doriLevels[index].color)));
		sides.material.color.set(color('text-secondary'));
		requestRender();
	}

	function zoomView(amount: number) {
		if (controls.enabled) customOrbit = true;
		if (!controls.enabled) {
			drawing.zoom = Math.min(20, Math.max(0.25, drawing.zoom / amount));
			drawing.updateProjectionMatrix();
			requestRender();
			return;
		}
		const offset = camera.position.clone().sub(controls.target).multiplyScalar(amount);
		camera.position.copy(controls.target).add(offset);
		controls.update();
		requestRender();
	}

	function panView(dx: number, dy: number) {
		if (!width || !height || measure.picking) return;
		measure.clear();
		if (view === 'orbit') {
			customOrbit = true;
			controls.pan(dx, dy);
		} else {
			// Translate in the drawing's screen plane, including rotated side elevations.
			const metresPerPixel = (drawing.top - drawing.bottom) / (height * drawing.zoom);
			const delta = new Vector3(-dx, dy, 0).multiplyScalar(metresPerPixel).applyQuaternion(drawing.quaternion);
			drawingOffset.add(delta);
			drawing.position.add(delta);
			drawing.updateMatrixWorld();
		}
		requestRender();
	}

	function rotateView(horizontal: number, vertical: number) {
		if (!controls.enabled) return;
		customOrbit = true;
		controls.rotateLeft(horizontal);
		controls.rotateUp(vertical);
		requestRender();
	}

	controls.addEventListener('start', () => { customOrbit = true; });
	controls.addEventListener('change', requestRender);
	const dimensions = new ResizeObserver(() => { resize(); requestRender(); });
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
		setModel, setLayers, setDori, highlightDori, setRecordingWidth, setView, setPreview, zoomView, panView, rotateView, requestRender,
		dispose() {
			dimensions.disconnect();
			theme.disconnect();
			window.removeEventListener('resize', resize);
			controls.removeEventListener('change', requestRender);
			controls.dispose();
			if (frame !== undefined) cancelAnimationFrame(frame);
			editor.dispose();
			floor.texture.dispose();
			previewFloor.dispose();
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
