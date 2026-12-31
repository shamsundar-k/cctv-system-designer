import { Vector3, type Camera } from 'three';
import type { Coverage } from './geometry';
import type { Layers } from './layers';
import type { View } from './fov-scene';
import { groundPixelDensity, hasDoriBand, type DoriZone } from './dori.ts';

type Point = { x: number; y: number };
type Box = Point & { w: number; h: number };
const metres = (value: number) => Number(Math.abs(value) < 0.01 ? value.toPrecision(2) : value.toFixed(2)) + ' m';
const densityFormat = new Intl.NumberFormat('en', { maximumSignificantDigits: 3 });

export function drawOverlay(ctx: CanvasRenderingContext2D, camera: Camera,
	width: number, height: number, azimuth: number,
	view: View, zones: DoriZone[], subject: Vector3 | undefined, model: Coverage,
	layers: Layers, hit: Vector3 | null, wallStart: Vector3 | null, recordingWidth: number | null) {
	const styles = getComputedStyle(ctx.canvas);
	const color = (name: string) => styles.getPropertyValue('--color-' + name).trim();
	const ink = color('text-primary');
	const muted = color('text-secondary');
	const paper = color('bg-surface');
	const accent = color('selected-border');
	const blindInk = color('error');
	const targetInk = color('success');
	const maxInk = color('info');
	const compass = { x: width - 39, y: 39, w: 62, h: 62 };
	const occupied: Box[] = view === 'side' ? [] : [compass];
	ctx.clearRect(0, 0, width, height);
	ctx.font = '600 12px system-ui';
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	ctx.lineWidth = 1.2;

	function project(point: Vector3) {
		const p = point.clone().project(camera);
		return { x: (1 + p.x) * width / 2, y: (1 - p.y) * height / 2, visible: Math.abs(p.z) <= 1 };
	}
	function line(a: Point, b: Point, stroke: string) {
		ctx.strokeStyle = stroke;
		ctx.beginPath();
		ctx.moveTo(a.x, a.y);
		ctx.lineTo(b.x, b.y);
		ctx.stroke();
	}
	function dot(p: Point, radius: number, fill: string) {
		ctx.fillStyle = fill;
		ctx.beginPath();
		ctx.arc(p.x, p.y, radius, 0, 2 * Math.PI);
		ctx.fill();
	}
	function free({ x, y, w, h }: Box) {
		return x > w / 2 + 4 && x < width - w / 2 - 4 && y > h / 2 + 4 && y < height - h / 2 - 4
			&& !occupied.some((b) => 2 * Math.abs(x - b.x) < w + b.w + 8 && 2 * Math.abs(y - b.y) < h + b.h + 8);
	}
	function caption(text: string, box: Box, fill = paper, foreground = ink) {
		occupied.push(box);
		ctx.fillStyle = fill;
		ctx.beginPath();
		ctx.roundRect(box.x - box.w / 2, box.y - box.h / 2, box.w, box.h, 6);
		ctx.fill();
		ctx.fillStyle = foreground;
		ctx.fillText(text, box.x, box.y);
	}

	const mount = project(new Vector3());
	const bearing = model.optics.bearingDeg * Math.PI / 180;
	const along = (d: number) => project(new Vector3(Math.sin(bearing) * d, Math.cos(bearing) * d, 0));
	function drawMeasurement(hit: Vector3) {
		const end = project(hit);
		if (end.visible && mount.visible) {
			ctx.setLineDash([5, 4]);
			line(mount, end, ink);
			ctx.setLineDash([]);
			dot(end, 5, paper);
			dot(end, 3.5, accent);
			const density = groundPixelDensity(model, recordingWidth, hit.x, hit.y);
			const text = metres(hit.length()) + (density === null ? '' : ` · ${densityFormat.format(density)} px/m`);
			const w = ctx.measureText(text).width + 18;
			const x = Math.max(w / 2 + 6, Math.min(width - w / 2 - 6, end.x));
			const y = end.y < 38 || (x > width - w / 2 - 74 && end.y < 110) ? end.y + 27 : end.y - 27;
			caption(text, { x, y, w, h: 24 }, ink, paper);
		}
	}

	if (layers.dimensions && view !== 'side' && model.groundVisible) {
		const [tl, tr, br, bl] = model.footprint.vertices.map((v) =>
			project(new Vector3(v.eastM, v.northM, 0)));
		const centre = along((model.near + model.far) / 2);
		const housing = project(new Vector3(0, 0, model.optics.heightM));
		const near = along(model.near);
		const far = along(model.far);
		for (const [a, b, midpoint, name, span] of [
			[tl, tr, far, model.target.heightM > 0 ? 'Width at limit' : 'Far width', model.farWidth],
			[bl, br, near, 'Near width', model.nearWidth]
		] as const) {
			const text = name + ' ' + metres(span);
			const length = Math.hypot(b.x - a.x, b.y - a.y);
			// In orbit the edge can turn end-on or cross the camera's clipping plane.
			if (!a.visible || !b.visible || length < 1) {
				if (midpoint.visible) label(text, midpoint, 0, -24);
				continue;
			}
			const ux = (b.x - a.x) / length;
			const uy = (b.y - a.y) / length;
			// Offset in screen pixels so the dimension stays parallel to its projected edge.
			const sign = (centre.x - a.x) * uy - (centre.y - a.y) * ux >= 0 ? 1 : -1;
			const nx = -uy * sign;
			const ny = ux * sign;
			const at = (t: number, offset: number) => ({
				x: a.x + ux * t + nx * offset, y: a.y + uy * t + ny * offset
			});
			const gap = 12;
			const head = Math.min(7, length / 3);
			line(at(0, gap), at(length, gap), ink);
			for (const t of [0, length]) {
				line(at(t, 3), at(t, gap + 4), muted);
				const base = t === 0 ? head : length - head;
				for (const side of [-1, 1]) line(at(t, gap), at(base, gap + side * head / 2), ink);
			}

			const w = ctx.measureText(text).width + 14;
			const h = 22;
			const pad = Math.abs(nx) * w / 2 + Math.abs(ny) * h / 2 + 5;
			const box = [gap + pad, -pad - 3].flatMap((offset) =>
				[0, 26, -26, 52, -52, 78, -78].map((shift) => ({
					...at(length / 2 + shift, offset), w, h
				}))
			).find((box) => free(box) && [mount, housing, near, far].every((p) =>
				Math.abs(box.x - p.x) > w / 2 + 12 || Math.abs(box.y - p.y) > h / 2 + 12));
			if (box) caption(text, box);
			else if (midpoint.visible) label(text, midpoint, 0, -24);
		}
	}

	function label(text: string, p: Point, dx = 0, dy = 0, foreground = ink) {
		const w = ctx.measureText(text).width + 16;
		for (const offset of [0, -25, 25, -50, 50]) {
			const box = { x: Math.max(w / 2 + 6, Math.min(width - w / 2 - 6, p.x + dx)),
				y: p.y + dy + offset, w, h: 21 };
			if (!free(box)) continue;
			caption(text, box, paper, foreground);
			return;
		}
	}

	if (layers.dimensions) {
		const { heightM, hFovDeg, vFovDeg, tiltDownDeg, bearingDeg } = model.optics;
		const angle = (v: number) => Number(v.toFixed(2)) + '°';
		if (view === 'orbit') {
			if (subject) label(metres(subject.length()) + ' from mount', project(subject), 0, 22);
		} else if (view === 'side') {
			const lens = project(new Vector3(0, 0, heightM));
			function dimension(a: Point, b: Point, text: string, dx: number, dy: number, foreground = ink) {
				const shift = (p: Point) => ({ x: p.x + dx, y: p.y + dy });
				line(shift(a), shift(b), foreground);
				for (const p of [a, b]) {
					line(p, shift(p), muted);
					dot(shift(p), 2.5, foreground);
				}
				label(text, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, dx, dy, foreground);
			}
			line({ x: 0, y: mount.y }, { x: width, y: mount.y }, muted);
			if (model.groundVisible && model.near > 0.005)
				dimension(mount, along(model.near), 'Blind ' + metres(model.near), 0, 22, blindInk);
			if (model.target.heightM === 0) {
				dimension(mount, along(model.far), 'Target / Max ' + metres(model.far), 0, 52, targetInk);
			} else {
				dimension(mount, along(model.far), 'Target ' + metres(model.far), 0, 52, targetInk);
				if (model.topRayHitsGround && model.topGroundDistance !== null) {
					dimension(mount, along(model.topGroundDistance), 'Max ' + metres(model.topGroundDistance), 0, 82, maxInk);
				} else {
					const text = model.topGroundDistance === null ? 'Max: no ground intersection'
						: 'Max ' + metres(model.topGroundDistance) + ' (off view)';
					label(text, along(model.far / 2), 0, 82, maxInk);
				}
				const target = project(new Vector3(model.target.eastM, model.target.northM, model.target.heightM));
				dimension(along(model.far), target, 'Target height ' + metres(model.target.heightM), 26, 0, targetInk);
			}
			dimension(mount, lens, 'Camera height ' + metres(heightM), -26, 0);
			label('VFOV ' + angle(vFovDeg) + '   ·   Tilt ' + angle(Math.abs(tiltDownDeg)) +
				(tiltDownDeg < 0 ? ' up' : ' down'), lens, 84, -38);
		} else {
			label('HFOV ' + angle(hFovDeg) + '   ·   Bearing ' + angle(bearingDeg), mount, 0, 38);
			if (model.groundVisible && model.near > 0.005)
				label('Blind ' + metres(model.near), along(model.near / 2), -48, 0, blindInk);
			for (const zone of zones) {
				if (!hasDoriBand(zone) || zone.distance === null) continue;
				const p = along(zone.distance);
				dot(p, 4, color(zone.level.color));
				label(zone.level.name + ' ' + metres(zone.distance), p, 68);
			}
		}
	}

	// The cursor should never cause the rest of the annotations to reflow.
	if (wallStart) {
		const start = project(wallStart);
		const end = hit && project(hit);
		ctx.lineWidth = 2;
		if (start.visible && end?.visible) {
			line(start, end, accent);
			dot(end, 4, accent);
			if (hit && hit.distanceTo(wallStart) >= 0.1) {
				const text = metres(hit.distanceTo(wallStart));
				caption(text, { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 - 14, w: ctx.measureText(text).width + 14, h: 20 });
			}
		}
		if (start.visible) dot(start, 4, accent);
	} else if (hit) drawMeasurement(hit);
	if (view === 'side') return;
	dot(compass, 27, paper);
	ctx.save();
	ctx.translate(compass.x, compass.y);
	ctx.rotate(azimuth);
	ctx.fillStyle = color('warning');
	ctx.fillText('N', 0, -17);
	ctx.beginPath();
	ctx.moveTo(0, -10);
	ctx.lineTo(6, 10);
	ctx.lineTo(0, 6);
	ctx.lineTo(-6, 10);
	ctx.fill();
	ctx.restore();
}
