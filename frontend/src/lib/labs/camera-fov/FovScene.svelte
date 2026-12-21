<script lang="ts">
	import { onMount } from 'svelte';
	import type { createFovScene } from './fov-scene';
	import { groundGridStep, type Coverage } from './geometry';

	let { model }: { model: Coverage } = $props();
	let canvas: HTMLCanvasElement;
	let viewer = $state.raw<ReturnType<typeof createFovScene>>();
	let status = $state<'loading' | 'ready' | 'unavailable' | 'lost'>('loading');
	let ready = $derived(status === 'ready');
	const gridStep = $derived(groundGridStep(model.reach));
	const guideId = $props.id();
	const controlsClass = 'min-h-9 rounded-md border border-ui-border-default px-2.5 text-xs font-semibold hover:bg-ui-interactive-hover disabled:bg-ui-disabled-bg disabled:text-ui-disabled-text';

	onMount(() => {
		let mounted = true;
		const viewport = canvas;
		const onLost = (event: Event) => {
			event.preventDefault();
			status = 'lost';
		};
		const onRestored = () => {
			status = 'ready';
			viewer?.requestRender();
		};
		import('./fov-scene').then(({ createFovScene }) => {
			if (!mounted) return;
			viewer = createFovScene(viewport);
			viewport.addEventListener('webglcontextlost', onLost);
			viewport.addEventListener('webglcontextrestored', onRestored);
			status = 'ready';
		}).catch(() => {
			if (mounted) status = 'unavailable';
		});
		return () => {
			mounted = false;
			viewport.removeEventListener('webglcontextlost', onLost);
			viewport.removeEventListener('webglcontextrestored', onRestored);
			viewer?.dispose();
		};
	});

	$effect(() => {
		if (ready) viewer?.setModel(model);
	});

	function handleKey(event: KeyboardEvent) {
		if (!viewer || !ready || event.altKey || event.ctrlKey || event.metaKey) return;
		const step = Math.PI / 18;
		switch (event.key) {
			case 'ArrowLeft': viewer.rotateView(step, 0); break;
			case 'ArrowRight': viewer.rotateView(-step, 0); break;
			case 'ArrowUp': viewer.rotateView(0, step); break;
			case 'ArrowDown': viewer.rotateView(0, -step); break;
			case '+': case '=': viewer.zoomView(0.8); break;
			case '-': viewer.zoomView(1.25); break;
			case 'Home': viewer.setView('orbit'); break;
			default: return;
		}
		event.preventDefault();
	}
</script>

{#if status === 'unavailable' || status === 'lost'}
	<p role="status" class="rounded-lg border border-ui-border-default bg-ui-bg-elevated p-4 text-sm">
		{status === 'lost'
			? 'The browser lost its WebGL 2 connection. The 3D view will return when the connection is restored.'
			: 'The 3D view is unavailable because this browser could not start WebGL 2. Check browser support and hardware acceleration.'}
		Coverage calculations are still available below.
	</p>
{/if}
<section hidden={status === 'unavailable' || status === 'lost'} class="min-w-0 overflow-hidden rounded-lg border border-ui-border-default bg-ui-bg-surface" aria-label="Three-dimensional field of view">
	<div class="flex flex-wrap items-center justify-between gap-2 border-b border-ui-border-subtle px-3 py-2.5">
		<div class="flex flex-wrap gap-1.5" role="group" aria-label="3D viewpoint">
			<button type="button" class={controlsClass} disabled={!ready} onclick={() => viewer?.setView('orbit')}>Reset view</button>
			<button type="button" class={controlsClass} disabled={!ready} onclick={() => viewer?.setView('top')}>Top</button>
			<button type="button" class={controlsClass} disabled={!ready} onclick={() => viewer?.setView('side')}>Side</button>
		</div>
		<div class="flex gap-1.5" role="group" aria-label="3D zoom">
			<button type="button" class={controlsClass} aria-label="Zoom out" disabled={!ready} onclick={() => viewer?.zoomView(1.25)}>−</button>
			<button type="button" class={controlsClass} aria-label="Zoom in" disabled={!ready} onclick={() => viewer?.zoomView(0.8)}>+</button>
		</div>
	</div>
	<div class="stage relative bg-ui-bg-subtle">
		<canvas bind:this={canvas} class="block h-full w-full focus-visible:-outline-offset-3" class:invisible={!ready}
			tabindex={ready ? 0 : -1} aria-label="3D camera field of view" aria-describedby={guideId} onkeydown={handleKey}></canvas>
		{#if !ready}
			<div class="absolute inset-0 grid place-items-center p-5 text-center">
				<div class="rounded-lg border border-ui-border-default bg-ui-bg-elevated px-5 py-4">
					<p role="status" class="text-sm text-ui-text-secondary">Loading the 3D view…</p>
				</div>
			</div>
		{/if}
	</div>
	<div id={guideId} class="flex flex-wrap gap-x-4 gap-y-1 border-t border-ui-border-subtle px-3 py-2.5 text-xs text-ui-text-secondary">
		<span>Drag or use arrow keys to orbit. Use the zoom buttons or pinch.</span>
		<span>+X east · +Y north · +Z up</span>
		<span>{gridStep} m per grid cell</span>
		<span>Dashed line · Optical axis</span>
	</div>
</section>

<style>
	.stage { height: clamp(300px, 62vw, 465px); }
</style>
