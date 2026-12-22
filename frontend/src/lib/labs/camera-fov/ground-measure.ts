import { Plane, Raycaster, Vector2, Vector3, type PerspectiveCamera } from 'three';

export function groundMeasure(canvas: HTMLCanvasElement, camera: PerspectiveCamera, render: () => void) {
	const plane = new Plane(new Vector3(0, 0, 1), 0);
	const ray = new Raycaster();
	const events = new AbortController();
	const options = { signal: events.signal };
	let start: Vector2 | null = null;
	let point: Vector3 | null = null;
	let enabled = true;
	let limit = 0;

	function clear() {
		if (point) render();
		point = null;
	}

	function measure(event: PointerEvent) {
		if (!enabled) return;
		const rect = canvas.getBoundingClientRect();
		ray.setFromCamera(new Vector2(
			2 * (event.clientX - rect.left) / rect.width - 1,
			1 - 2 * (event.clientY - rect.top) / rect.height
		), camera);
		const hit = ray.ray.intersectPlane(plane, new Vector3());
		point = hit && Math.max(Math.abs(hit.x), Math.abs(hit.y)) <= limit ? hit : null;
		render();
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
		if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) <= 5) measure(event);
		start = null;
	}, options);
	canvas.addEventListener('pointercancel', () => { start = null; clear(); }, options);
	canvas.addEventListener('pointerleave', (event) => {
		if (event.pointerType !== 'touch') clear();
	}, options);
	return {
		clear,
		get point() { return point; },
		enable(value: boolean) { enabled = value; if (!value) clear(); },
		setLimit(value: number) { limit = value; clear(); },
		dispose() { events.abort(); }
	};
}
