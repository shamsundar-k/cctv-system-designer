import { Plane, Raycaster, Vector2, Vector3, type Camera } from 'three';

export function groundMeasure(canvas: HTMLCanvasElement, camera: Camera, render: () => void) {
	const plane = new Plane(new Vector3(0, 0, 1), 0);
	const ray = new Raycaster();
	const events = new AbortController();
	const options = { signal: events.signal };
	let start: Vector2 | null = null;
	let point: Vector3 | null = null;
	let onPick: ((hit: Vector3) => void) | null = null;
	let enabled = true;
	let limit = 0;

	function clear() {
		if (point) render();
		point = null;
	}

	function groundAt(x: number, y: number) {
		ray.setFromCamera(new Vector2(x, y), camera);
		if (Math.abs(ray.ray.direction.z) < 1e-10) return null;
		const hit = ray.ray.intersectPlane(plane, new Vector3());
		return hit && Math.max(Math.abs(hit.x), Math.abs(hit.y)) <= limit ? hit : null;
	}

	function measure({ clientX, clientY }: MouseEvent) {
		if (!enabled && !onPick) return;
		const rect = canvas.getBoundingClientRect();
		point = groundAt(
			2 * (clientX - rect.left) / rect.width - 1,
			1 - 2 * (clientY - rect.top) / rect.height
		);
		render();
	}

	function confirm() {
		if (!point || !onPick) return;
		const accept = onPick;
		const hit = point;
		onPick = null;
		clear();
		accept(hit);
	}

	canvas.addEventListener('pointerdown', (event) => {
		clear();
		start = event.isPrimary && event.button === 0 ? new Vector2(event.clientX, event.clientY) : null;
	}, options);
	canvas.addEventListener('pointermove', (event) => {
		if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 5) start = null;
		if (!event.buttons && event.pointerType !== 'touch') measure(event);
	}, options);
	canvas.addEventListener('pointerup', (event) => {
		if (start && event.isPrimary && Math.hypot(event.clientX - start.x, event.clientY - start.y) <= 5) {
			measure(event);
			confirm();
		}
		start = null;
	}, options);
	canvas.addEventListener('pointercancel', () => { start = null; clear(); }, options);
	canvas.addEventListener('pointerleave', (event) => {
		if (event.pointerType !== 'touch') clear();
	}, options);
	return {
		setCamera(next: Camera) { camera = next; },
		clear, groundAt,
		get picking() { return onPick !== null; },
		pick(callback: typeof onPick, initial?: Vector3) {
			start = null;
			onPick = callback;
			clear();
			if (callback && initial) {
				point = initial.clone();
				render();
			}
		},
		move(dx: number, dy: number) {
			if (!onPick) return;
			const cursor = point ? point.clone().project(camera) : new Vector3();
			point = groundAt(cursor.x + dx, cursor.y + dy) ?? point;
			render();
		},
		confirm,
		get point() { return point; },
		enable(value: boolean) { enabled = value; if (!value) clear(); },
		setLimit(value: number) { limit = value; clear(); },
		dispose() { events.abort(); }
	};
}
