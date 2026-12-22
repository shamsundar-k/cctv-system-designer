<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import CameraWindow from './CameraWindow.svelte';
	import SceneModels from './SceneModels.svelte';
	import { imageAspect } from './camera-view';
	import { defaultLayers, layerNames, type Layers } from './layers';
	import type { createFovScene } from './fov-scene';
	import type { EditorState, ModelKind } from './people-editor';
	import type { SubjectBounds } from './subject-bounds';
	import type { DoriLevelName, DoriZone } from './dori';
	import { groundGridStep, nearBlindArea, type Coverage } from './geometry';

	let { model, framing, panel, zones, highlightedDori, recordingWidth, showDori = $bindable() }: {
		model: Coverage | null; framing: Coverage | null; panel: Snippet; zones: DoriZone[];
		highlightedDori: DoriLevelName | null; recordingWidth: number | null; showDori: boolean;
	} = $props();
	const doriAvailable = $derived(recordingWidth !== null);
	let canvas: HTMLCanvasElement;
	let overlay: HTMLCanvasElement;
	let preview = $state<HTMLCanvasElement>();
	let visible = $state(true);
	let viewportWidth = $state(0);
	let viewportHeight = $state(0);

	let layers = $state({ ...defaultLayers });
	const keys = Object.keys(layerNames) as (keyof Layers)[];
	let viewer = $state.raw<ReturnType<typeof createFovScene>>();
	let status = $state<'loading' | 'ready' | 'unavailable' | 'lost'>('loading');
	let unavailable = $derived(status === 'unavailable' || status === 'lost');
	let ready = $derived(status === 'ready');
	let placing = $state<ModelKind | 'move' | null>(null);
	let editor = $state.raw<EditorState>({ selection: null, dragging: false, models: [] });
	let subjectBounds = $state.raw<SubjectBounds | null>(null);
	const gridStep = $derived(framing && groundGridStep(framing.reach));
	const guideId = $props.id();
	const addObjectsId = guideId + '-add-objects';
	let addObjectsOpen = $state(false);
	let addObjectsButton: HTMLButtonElement;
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
			viewer = createFovScene(viewport, overlay, (state, bounds) => {
				editor = state;
				subjectBounds = bounds;
			});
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
		if (ready && model && framing) viewer?.setModel(model, framing);
		else cancelPlacement();
	});

	$effect(() => {
		viewer?.setLayers({ ...layers });
	});

	$effect(() => {
		viewer?.setDori(model, zones);
	});

	$effect(() => {
		viewer?.setRecordingWidth(recordingWidth);
	});

	$effect(() => {
		viewer?.highlightDori(highlightedDori);
	});

	$effect(() => {
		viewer?.setPreview(preview);
	});

	function cancelPlacement() {
		viewer?.editor.cancel();
		placing = null;
	}

	function startPlacement(mode: ModelKind | 'move') {
		if (!viewer || !ready || !model) return;
		addObjectsOpen = false;
		placing = mode;
		const done = () => { placing = null; };
		if (mode === 'move') viewer.editor.move(done);
		else viewer.editor.place(done, mode);
		canvas.focus({ preventScroll: true });
	}

	function dismissAddObjects(event: KeyboardEvent) {
		if (event.key !== 'Escape' || !addObjectsOpen) return;
		event.preventDefault();
		addObjectsOpen = false;
		addObjectsButton.focus();
	}

	function deleteSelected() {
		viewer?.editor.deleteSelected();
		canvas.focus({ preventScroll: true });
	}

	function clearScene() {
		viewer?.editor.clearScene();
		placing = null;
		canvas.focus({ preventScroll: true });
	}

	function handleKey(event: KeyboardEvent) {
		if (!viewer || !ready || !model || event.altKey || event.ctrlKey || event.metaKey) return;
		if (placing) {
			switch (event.key) {
				case 'ArrowLeft': viewer.movePlacement(-0.02, 0); break;
				case 'ArrowRight': viewer.movePlacement(0.02, 0); break;
				case 'ArrowUp': viewer.movePlacement(0, 0.02); break;
				case 'ArrowDown': viewer.movePlacement(0, -0.02); break;
				case 'Enter': viewer.confirmPlacement(); break;
				case 'Escape': cancelPlacement(); break;
				default: return;
			}
			event.preventDefault();
			return;
		}
		const step = Math.PI / 18;
		switch (event.key) {
			case 'ArrowLeft': viewer.rotateView(step, 0); break;
			case 'ArrowRight': viewer.rotateView(-step, 0); break;
			case 'ArrowUp': viewer.rotateView(0, step); break;
			case 'ArrowDown': viewer.rotateView(0, -step); break;
			case '+': case '=': viewer.zoomView(0.8); break;
			case '-': viewer.zoomView(1.25); break;
			case 'Escape': cancelPlacement(); break;
			case 'Delete': viewer.editor.deleteSelected(); break;
			case 'p': case 'P': viewer.editor.cycle(); break;
			case 'm': case 'M': if (editor.selection && !editor.dragging) startPlacement('move'); break;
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
<section class="flex flex-1 flex-col min-w-0 overflow-hidden rounded-lg border border-ui-border-default bg-ui-bg-surface" aria-label="Three-dimensional field of view">
	<div hidden={unavailable} class="flex flex-wrap items-center justify-between gap-2 border-b border-ui-border-subtle px-3 py-2.5">
		<div class="flex flex-wrap gap-1.5" role="group" aria-label="3D viewpoint">
			<button type="button" class={controlsClass} disabled={!ready} onclick={() => viewer?.setView('orbit')}>Reset view</button>
			<button type="button" class={controlsClass} disabled={!ready} onclick={() => viewer?.setView('top')}>Top</button>
			<button type="button" class={controlsClass} aria-pressed={visible} disabled={!ready}
				onclick={() => visible = !visible}>Camera view</button>
			<div class="relative" onfocusout={event => {
				if (!event.currentTarget.contains(event.relatedTarget as Node | null)) addObjectsOpen = false;
			}}>
				<button type="button" bind:this={addObjectsButton} class={controlsClass}
					disabled={!ready || !model || !!placing || editor.dragging}
					aria-expanded={addObjectsOpen} aria-controls={addObjectsId}
					onclick={() => addObjectsOpen = !addObjectsOpen} onkeydown={dismissAddObjects}>
					Add objects <span aria-hidden="true">▾</span>
				</button>
				<div id={addObjectsId} hidden={!addObjectsOpen}
					class="absolute left-0 top-full z-20 mt-1 min-w-full rounded-md border border-ui-border-default bg-ui-bg-elevated p-1 shadow-md">
					<button type="button" class="block w-full rounded px-3 py-2 text-left text-xs hover:bg-ui-interactive-hover"
						onclick={() => startPlacement('person')} onkeydown={dismissAddObjects}>Person</button>
					<button type="button" class="block w-full rounded px-3 py-2 text-left text-xs hover:bg-ui-interactive-hover"
						onclick={() => startPlacement('wall')} onkeydown={dismissAddObjects}>Wall</button>
				</div>
			</div>
		</div>
		{#if placing}
			<span role="status" class="text-xs">
				{placing === 'wall' ? 'Pick two ground points to draw a wall.' : placing === 'move' ? 'Pick a new ground position.' : 'Pick a ground position for the person.'}
				Use arrows and Enter for keyboard placement.
			</span>
			<button type="button" class={controlsClass} onclick={cancelPlacement}>Cancel placement</button>
		{/if}
		<div class="flex gap-1.5" role="group" aria-label="3D zoom">
			<button type="button" class={controlsClass} aria-label="Zoom out" disabled={!ready} onclick={() => viewer?.zoomView(1.25)}>−</button>
			<button type="button" class={controlsClass} aria-label="Zoom in" disabled={!ready} onclick={() => viewer?.zoomView(0.8)}>+</button>
		</div>
	</div>
	<div hidden={unavailable} role="group" aria-label="3D display options" class="flex flex-wrap gap-x-4 gap-y-2 border-b border-ui-border-subtle px-3 py-2 text-xs">
		{#each keys as key}
			<label class="flex cursor-pointer items-center gap-1.5">
				<input type="checkbox" class="size-4 accent-ui-selected-border" bind:checked={layers[key]} disabled={!ready} />
				{layerNames[key]}
			</label>
		{/each}
		<label class="flex cursor-pointer items-center gap-1.5">
			<input type="checkbox" class="size-4 accent-ui-selected-border" checked={showDori && doriAvailable}
				onchange={event => { showDori = event.currentTarget.checked; }} disabled={!ready || !doriAvailable} />
			Estimated DORI zones
		</label>
	</div>
	<div class="stage relative flex flex-1 flex-col bg-ui-bg-subtle" class:unavailable>
		<div class="panel flex flex-col gap-2">
			{@render panel()}
			{#if !unavailable}
				<SceneModels {editor} {placing} disabled={!ready || !model}
					select={id => viewer?.editor.select(id)}
					resizeWall={(id, dimension, metres) => viewer?.editor.resizeWall(id, dimension, metres)}
					move={() => startPlacement('move')} remove={deleteSelected} clear={clearScene} />
			{/if}
		</div>
		<div class="viewport relative flex-1" hidden={unavailable} bind:clientWidth={viewportWidth} bind:clientHeight={viewportHeight}>
			<canvas bind:this={canvas} class="block h-full w-full focus-visible:-outline-offset-3" class:cursor-crosshair={placing} class:invisible={!ready || !model}
				tabindex={ready && model ? 0 : -1} aria-label="3D camera field of view" aria-describedby={guideId} onkeydown={handleKey}></canvas>
			<canvas bind:this={overlay} aria-hidden="true" class="pointer-events-none absolute inset-0 h-full w-full" class:invisible={!ready || !model}></canvas>
			{#if ready && model && !placing && editor.selection}
				{@const person = editor.selection}
				<div class="pointer-events-none absolute inset-0 overflow-hidden" style:--x={person.x + 'px'} style:--y={person.y + 'px'}>
					<div aria-hidden="true" class="selection-ring"></div>
				</div>
			{/if}
			{#if !ready || !model}
				<div class="absolute inset-0 grid place-items-center p-5 text-center">
					<div class="rounded-lg border border-ui-border-default bg-ui-bg-elevated px-5 py-4">
						<p role="status" class="text-sm text-ui-text-secondary">{model ? 'Loading the 3D view...' : 'Check camera settings to restore the preview.'}</p>
					</div>
				</div>
			{/if}
			<CameraWindow bind:visible bind:preview width={viewportWidth} height={viewportHeight}
				ratio={model ? imageAspect(model.optics) : 16 / 9} {ready} {model} {subjectBounds} empty={!editor.models.length} />
		</div>
	</div>
	<div hidden={unavailable} id={guideId} class="flex flex-wrap gap-x-4 gap-y-1 border-t border-ui-border-subtle px-3 py-2.5 text-xs text-ui-text-secondary">
		{#if !placing}
			<span>Drag ground to orbit. Drag a model to move. P selects, M moves, Delete removes.</span>
			{#if layers.measure}<span>Hover or tap to measure from the mount. Press Esc to clear.</span>{/if}
		{/if}
		{#if gridStep}<span>{Number(gridStep.toPrecision(4))} m per grid cell</span>{/if}
		<span class="flex items-center gap-1.5"><span class="size-2.5 rounded-sm bg-ui-info"></span>Upper plane</span>
		<span class="flex items-center gap-1.5"><span class="size-2.5 rounded-sm bg-ui-warning"></span>Lower plane</span>
		<span class="flex items-center gap-1.5"><span class="size-2.5 rounded-sm bg-ui-success"></span>Ground footprint</span>
		{#if model && nearBlindArea(model)}
			<span class="flex items-center gap-1.5"><span class="w-4 border-t-2 border-dashed border-ui-error"></span>Near blind area</span>
		{/if}
		{#if model && model.target.heightM > 0}
			<span class="flex items-center gap-1.5"><span class="w-4 border-t-2 border-dashed border-ui-selected-border"></span>Top ray past target</span>
		{/if}
		{#if layers.axis}
			<span class="flex items-center gap-1.5"><span class="w-4 border-t-2 border-dashed border-ui-text-primary"></span>Optical axis</span>
		{/if}
	</div>
</section>

<style>
	.viewport { min-height: clamp(300px, 55dvh, 480px); }
	.viewport > canvas { position: absolute; inset: 0; }
	.camera-view { width: min(calc(100% - 24px), max(14rem, 35%)); }
	.selection-ring {
		position: absolute;
		left: var(--x);
		top: var(--y);
		transform: translate(-50%, -50%);
		width: 32px;
		height: 14px;
		border: 2px solid var(--color-selected-border);
		border-radius: 50%;
		box-shadow: 0 0 0 2px var(--color-bg-surface);
	}
	.panel { padding: 12px; }
	@media (min-width: 1000px) {
		.panel > :global(section:has([aria-expanded="true"])) { width: 100%; }
		.viewport { min-height: 360px; }
		.stage:not(.unavailable) .panel {
			position: absolute;
			inset: 12px auto 12px 12px;
			z-index: 1;
			width: 19rem;
			align-items: flex-start;
			max-width: calc(100% - 24px);
			padding: 0;
			pointer-events: none;
		}
	}
</style>
