import { Group, Raycaster, Vector2, Vector3, type Mesh, type PerspectiveCamera } from 'three';
import { createPersonModel } from './reference-people.ts';
import type { groundMeasure } from './ground-measure.ts';

type Person = { id: number; mesh: Mesh };
export type EditorState = {
	dragging: boolean;
	ids: number[];
	selection: { id: number; x: number; y: number } | null;
};
type Drag = { pointer: number; person: Person; origin: Vector3; start: Vector2; feet: Vector2; moved: boolean };

export function createPeopleEditor(canvas: HTMLCanvasElement, camera: PerspectiveCamera,
	measure: ReturnType<typeof groundMeasure>, render: () => void) {
	const group = new Group();
	const people: Person[] = [];
	const events = new AbortController();
	const options = { capture: true, signal: events.signal };
	const ray = new Raycaster();
	let model: ReturnType<typeof createPersonModel> | undefined;
	let selected: Person | undefined;
	let drag: Drag | undefined;
	let nextId = 1;

	function position(person: Person, point: Vector3) {
		person.mesh.position.copy(point);
		person.mesh.rotation.z = Math.atan2(point.x, -point.y);
		render();
	}

	function add(point: Vector3) {
		model ??= createPersonModel();
		const person = { id: nextId++, mesh: model.place(point.x, point.y) };
		people.push(person);
		group.add(person.mesh);
		selected = person;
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
		if (hit) return people.find(person => person.mesh === hit.object);
		// A true-scale figure may be only a few pixels wide at the overview zoom.
		let best = touch ? 18 : 7;
		let nearest: Person | undefined;
		for (const person of people) {
			const feet = project(person.mesh.position);
			const span = project(person.mesh.position.clone().add(new Vector3(0, 0, 1.7))).sub(feet);
			const t = cursor.clone().sub(feet).dot(span) / (span.lengthSq() || 1);
			const distance = cursor.distanceTo(feet.addScaledVector(span, Math.max(0, Math.min(1, t))));
			if (distance < best) { best = distance; nearest = person; }
		}
		return nearest;
	}

	function finish(commit: boolean) {
		if (!drag) return;
		const { person, pointer, origin } = drag;
		drag = undefined;
		if (!commit) position(person, origin);
		if (canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
		render();
	}

	function cancel() {
		finish(false);
		measure.pick(null);
		selected = undefined;
		render();
	}

	// Claim only person gestures before OrbitControls sees the pointer down.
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
		drag = { pointer: event.pointerId, person: selected, origin, start, feet: project(origin), moved: false };
	}, options);

	function updateDrag(event: PointerEvent) {
		if (!drag || drag.pointer !== event.pointerId) return;
		const delta = screen(event).sub(drag.start);
		if (!drag.moved && delta.length() <= 4) return;
		drag.moved = true;
		const feet = delta.add(drag.feet);
		const hit = measure.groundAt(2 * feet.x / canvas.clientWidth - 1, 1 - 2 * feet.y / canvas.clientHeight);
		if (hit) position(drag.person, hit);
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
		group, cancel,
		state(): EditorState {
			const person = selected;
			const feet = person && project(person.mesh.position);
			return {
				dragging: !!drag?.moved,
				ids: people.map(({ id }) => id),
				selection: person && feet ? { id: person.id, x: feet.x, y: feet.y } : null
			};
		},
		place(done: () => void) {
			cancel();
			measure.pick((hit) => { add(hit); done(); });
		},
		move(done: () => void) {
			if (!selected || drag) return;
			const person = selected;
			measure.pick((hit) => {
				position(person, hit);
				done();
			}, person.mesh.position);
			render();
		},
		select(id: number) {
			if (drag || measure.picking) return;
			selected = people.find(person => person.id === id);
			measure.clear();
			render();
		},
		cycle() {
			if (!people.length || drag || measure.picking) return;
			selected = people[selected ? (people.indexOf(selected) + 1) % people.length : 0];
			measure.clear();
			render();
		},
		deleteSelected() {
			if (!selected || drag || measure.picking) return;
			people.splice(people.indexOf(selected), 1);
			group.remove(selected.mesh);
			selected = undefined;
			render();
		},
		dispose() {
			events.abort();
			group.removeFromParent();
			model?.dispose();
		}
	};
}
