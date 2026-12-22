import { Group, Raycaster, Vector2, Vector3, type Mesh, type Camera } from 'three';
import { createPersonModel } from './reference-people.ts';
import { createWallModel, minimumWallDimension, wallDimensionAxis, type WallDimension } from './reference-wall.ts';
import type { groundMeasure } from './ground-measure.ts';

export type ModelKind = 'person' | 'wall';
type ModelEntry = { id: number; kind: ModelKind };
type PlacedModel = ModelEntry & { mesh: Mesh };
export type EditorState = {
	dragging: boolean;
	models: ModelEntry[];
	selection: { east: number; north: number; id: number; x: number; y: number; dimensions?: Record<WallDimension, number> } | null;
};
type Drag = { pointer: number; object: PlacedModel; origin: Vector3; start: Vector2; feet: Vector2; moved: boolean };

export function createPeopleEditor(canvas: HTMLCanvasElement, camera: Camera,
	measure: ReturnType<typeof groundMeasure>, render: () => void) {
	const group = new Group();
	const models: PlacedModel[] = [];
	const events = new AbortController();
	const options = { capture: true, signal: events.signal };
	const ray = new Raycaster();
	let personModel: ReturnType<typeof createPersonModel> | undefined;
	let wallModel: ReturnType<typeof createWallModel> | undefined;
	let selected: PlacedModel | undefined;
	let drag: Drag | undefined;
	let wallStart: Vector3 | null = null;
	let nextId = 1;

	function position(object: PlacedModel, point: Vector3) {
		object.mesh.position.copy(point);
		if (object.kind === 'person') object.mesh.rotation.z = Math.atan2(point.x, -point.y);
		render();
	}

	function add(kind: ModelKind, mesh: Mesh) {
		const object = { id: nextId++, kind, mesh };
		models.push(object);
		group.add(object.mesh);
		selected = object;
		render();
	}

	function project(point: Vector3) {
		const p = point.clone().project(camera);
		return new Vector2((1 + p.x) * canvas.clientWidth / 2, (1 - p.y) * canvas.clientHeight / 2);
	}

	function screen(event: PointerEvent) {
		const bounds = canvas.getBoundingClientRect();
		return new Vector2(event.clientX - bounds.left, event.clientY - bounds.top);
	}

	function hitTest(cursor: Vector2, touch: boolean) {
		ray.setFromCamera(new Vector2(2 * cursor.x / canvas.clientWidth - 1, 1 - 2 * cursor.y / canvas.clientHeight), camera);
		const hit = ray.intersectObjects(group.children, false)[0];
		if (hit) return models.find(object => object.mesh === hit.object);
		// A true-scale figure may be only a few pixels wide at the overview zoom.
		let best = touch ? 18 : 7;
		let nearest: PlacedModel | undefined;
		for (const object of models) {
			const feet = project(object.mesh.position);
			const height = object.kind === 'wall' ? object.mesh.scale.z : 1.7;
			const span = project(object.mesh.position.clone().add(new Vector3(0, 0, height))).sub(feet);
			const t = cursor.clone().sub(feet).dot(span) / (span.lengthSq() || 1);
			const distance = cursor.distanceTo(feet.addScaledVector(span, Math.max(0, Math.min(1, t))));
			if (distance < best) { best = distance; nearest = object; }
		}
		return nearest;
	}

	function finish(commit: boolean) {
		if (!drag) return;
		const { object, pointer, origin } = drag;
		drag = undefined;
		if (!commit) position(object, origin);
		if (canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
		render();
	}

	function cancel() {
		finish(false);
		wallStart = null;
		measure.pick(null);
		selected = undefined;
		render();
	}

	// Claim only object gestures before OrbitControls sees the pointer down.
	canvas.addEventListener('pointerdown', (event) => {
		if (drag) { event.stopImmediatePropagation(); return; }
		if (measure.picking || !event.isPrimary || event.button !== 0) return;
		const start = screen(event);
		selected = hitTest(start, event.pointerType === 'touch');
		render();
		if (!selected) return;
		event.stopImmediatePropagation();
		event.preventDefault();
		canvas.focus({ preventScroll: true });
		measure.clear();
		canvas.setPointerCapture(event.pointerId);
		const origin = selected.mesh.position.clone();
		drag = { pointer: event.pointerId, object: selected, origin, start, feet: project(origin), moved: false };
	}, options);

	function updateDrag(event: PointerEvent) {
		if (!drag || drag.pointer !== event.pointerId) return;
		const delta = screen(event).sub(drag.start);
		if (!drag.moved && delta.length() <= 4) return;
		drag.moved = true;
		const feet = delta.add(drag.feet);
		const hit = measure.groundAt(2 * feet.x / canvas.clientWidth - 1, 1 - 2 * feet.y / canvas.clientHeight);
		if (hit) position(drag.object, hit);
	}

	canvas.addEventListener('pointermove', updateDrag, options);
	canvas.addEventListener('pointerup', (event) => {
		if (drag?.pointer !== event.pointerId) return;
		updateDrag(event);
		finish(true);
	}, options);
	for (const type of ['pointercancel', 'lostpointercapture'] as const) {
		canvas.addEventListener(type, (event) => {
			if (drag?.pointer === event.pointerId) finish(false);
		}, options);
	}

	return {
		setCamera(next: Camera) { camera = next; },
		group, cancel,
		get wallStart() { return wallStart; },
		get selectedPerson() { return selected?.kind === 'person' ? selected.mesh : null; },
		state(): EditorState {
			const object = selected;
			const feet = object && project(object.mesh.position);
			const scale = object?.kind === 'wall' ? object.mesh.scale : undefined;
			return {
				dragging: !!drag?.moved,
				models: models.map(({ id, kind }) => ({ id, kind })),
				selection: object && feet ? {
					east: object.mesh.position.x, north: object.mesh.position.y,
					id: object.id, x: feet.x, y: feet.y,
					dimensions: scale && { length: scale.x, height: scale.z, thickness: scale.y }
				} : null
			};
		},
		place(done: () => void, kind: ModelKind = 'person') {
			cancel();
			if (kind === 'wall') {
				measure.pick(start => {
					wallStart = start;
					function finishWall(end: Vector3) {
						if (start.distanceTo(end) < 0.1) {
							measure.pick(finishWall, end);
							return;
						}
						wallStart = null;
						wallModel ??= createWallModel();
						add('wall', wallModel.place(start, end));
						done();
					}
					measure.pick(finishWall, start);
				});
				return;
			}
			measure.pick(hit => {
				personModel ??= createPersonModel();
				add('person', personModel.place(hit.x, hit.y));
				done();
			});
		},
		move(done: () => void) {
			if (!selected || drag) return;
			const object = selected;
			measure.pick((hit) => {
				position(object, hit);
				done();
			}, object.mesh.position);
			render();
		},
		select(id: number) {
			if (drag || measure.picking) return;
			selected = models.find(object => object.id === id);
			measure.clear();
			render();
		},
		cycle() {
			if (!models.length || drag || measure.picking) return;
			selected = models[selected ? (models.indexOf(selected) + 1) % models.length : 0];
			measure.clear();
			render();
		},
		deleteSelected() {
			if (!selected || drag || measure.picking) return;
			models.splice(models.indexOf(selected), 1);
			group.remove(selected.mesh);
			selected = undefined;
			render();
		},
		resizeWall(id: number, dimension: WallDimension, metres: number) {
			if (selected?.id !== id || selected.kind !== 'wall' || drag || measure.picking) return;
			if (!Number.isFinite(metres) || metres < minimumWallDimension) return;
			selected.mesh.scale[wallDimensionAxis[dimension]] = metres;
			render();
		},
		clearScene() {
			cancel();
			group.clear();
			models.length = 0;
		},
		dispose() {
			events.abort();
			group.removeFromParent();
			personModel?.dispose();
			wallModel?.dispose();
		}
	};
}
