<script lang="ts">
	import type { Plot, Point } from './geometry';
	let { plot, view, description }: { plot: Plot; view: 'plan' | 'profile'; description: string } = $props();
	let canvas: HTMLCanvasElement;
	let width = $state(0);
	let height = $state(0);
	let pixelRatio = $state(1);
	const captionId = $props.id();

	$effect(() => {
		if (width < 1 || height < 1) return;
		const settings = { plot, view, width, height, pixelRatio };
		const redraw = () => draw(canvas, settings);
		let frame = requestAnimationFrame(redraw);
		const observer = new MutationObserver(() => {
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(redraw);
		});
		observer.observe(document.documentElement, { attributeFilter: ['data-theme'] });
		return () => {
			cancelAnimationFrame(frame);
			observer.disconnect();
		};
	});

	function draw(canvas: HTMLCanvasElement, { plot, view, width, height, pixelRatio }: {
		plot: Plot; view: 'plan' | 'profile'; width: number; height: number; pixelRatio: number;
	}) {
		const drawingContext = canvas.getContext('2d');
		if (!drawingContext) return;
		const context = drawingContext;
		const styles = getComputedStyle(canvas);
		const color = (token: string) => styles.getPropertyValue(`--color-${token}`).trim();
		const ratio = Math.min(pixelRatio, 2);
		canvas.width = Math.round(width * ratio);
		canvas.height = Math.round(height * ratio);
		context.scale(ratio, ratio);

		const { bounds, region, camera, aimEnd, groundSegment } = plot;
		const spanX = bounds.right - bounds.left;
		const spanY = bounds.top - bounds.bottom;
		const scale = Math.min((width - 56) / spanX, (height - 52) / spanY);
		if (scale <= 0) return;
		const plotWidth = spanX * scale;
		const plotHeight = spanY * scale;
		const left = 42 + (width - 56 - plotWidth) / 2;
		const top = 24 + (height - 52 - plotHeight) / 2;
		const bottom = top + plotHeight;
		const right = left + plotWidth;
		const x = (metres: number) => left + (metres - bounds.left) * scale;
		const y = (metres: number) => bottom - (metres - bounds.bottom) * scale;
		const tickTarget = 30 / scale;
		const tickMagnitude = 10 ** Math.floor(Math.log10(tickTarget));
		const tickStep = ([1, 2, 5, 10].find((step) => step * tickMagnitude >= tickTarget) ?? 10) * tickMagnitude;

		function path(points: Point[]) {
			context.beginPath();
			for (const [i, point] of points.entries()) {
				if (i === 0) context.moveTo(x(point.x), y(point.y));
				else context.lineTo(x(point.x), y(point.y));
			}
		}

		function line(from: Point, to: Point) {
			path([from, to]);
			context.stroke();
		}

		if (region.length) {
			path(region);
			context.closePath();
			context.fillStyle = color('selected-bg');
			context.fill();
		}

		context.font = `11px ${styles.fontFamily}`;
		context.strokeStyle = color('border-subtle');
		context.fillStyle = color('text-secondary');
		context.textAlign = 'center';
		context.textBaseline = 'top';
		for (let i = Math.ceil(bounds.left / tickStep); i * tickStep <= bounds.right; i += 1) {
			const tick = i * tickStep;
			line({ x: tick, y: bounds.bottom }, { x: tick, y: bounds.top });
			context.fillText(String(tick), x(tick), bottom + 5);
		}
		context.textAlign = 'right';
		context.textBaseline = 'middle';
		for (let i = Math.ceil(bounds.bottom / tickStep); i * tickStep <= bounds.top; i += 1) {
			const tick = i * tickStep;
			line({ x: bounds.left, y: tick }, { x: bounds.right, y: tick });
			context.fillText(String(tick), left - 6, y(tick));
		}

		context.strokeStyle = color('border-default');
		context.strokeRect(left, top, plotWidth, plotHeight);
		context.strokeStyle = color('border-strong');
		line({ x: 0, y: bounds.bottom }, { x: 0, y: bounds.top });
		line({ x: bounds.left, y: 0 }, { x: bounds.right, y: 0 });

		if (region.length) {
			path(region);
			context.closePath();
			context.strokeStyle = color('selected-border');
			context.lineWidth = 1.5;
			context.stroke();
		}
		if (groundSegment) {
			context.strokeStyle = color('selected-border');
			context.lineWidth = 3;
			line(...groundSegment);
		}

		context.strokeStyle = color('warning');
		context.lineWidth = 1.5;
		context.setLineDash([5, 4]);
		line(camera, aimEnd);
		context.setLineDash([]);
		context.beginPath();
		context.arc(x(camera.x), y(camera.y), 4.5, 0, 2 * Math.PI);
		context.fillStyle = color('bg-elevated');
		context.fill();
		context.lineWidth = 2;
		context.stroke();

		context.font = `600 11px ${styles.fontFamily}`;
		context.fillStyle = color('text-secondary');
		context.textAlign = 'left';
		context.textBaseline = 'alphabetic';
		context.fillText(view === 'plan' ? 'North / Y (m)' : 'Z (m)', left, top - 8);
		context.textAlign = 'right';
		context.fillText(view === 'plan' ? 'East / X (m)' : 'Forward (m)', right, bottom + 24);
	}
</script>

<svelte:window bind:devicePixelRatio={pixelRatio} />

<figure class="overflow-hidden rounded-lg border border-ui-border-default bg-ui-bg-surface" aria-labelledby={captionId} aria-describedby={`${captionId}-description`}>
	<figcaption id={captionId} class="border-b border-ui-border-subtle px-4 py-3">
		<h3 class="text-sm font-semibold">{view === 'plan' ? 'Top view' : 'Side view'}</h3>
		<p class="text-xs text-ui-text-secondary">{view === 'plan' ? 'Ground footprint' : 'Cross-section along the viewing direction'}</p>
	</figcaption>
	<p id={`${captionId}-description`} class="sr-only">{description}</p>
	<div class="plot" bind:clientWidth={width} bind:clientHeight={height}>
		<canvas bind:this={canvas} aria-hidden="true"></canvas>
	</div>
</figure>

<style>
	.plot { height: clamp(230px, 75vw, 300px); }
	canvas { display: block; width: 100%; height: 100%; }
</style>
