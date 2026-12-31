<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import CameraWindow from './CameraWindow.svelte';
	import SceneModels from './SceneModels.svelte';
	import { imageAspect } from './camera-view';
	import { defaultLayers, layerNames } from './layers';
	import type { createFovScene, View } from './fov-scene';
	import type { EditorState, ModelKind } from './people-editor';
	import type { SubjectBounds } from './subject-bounds';
	import { groundPixelDensity, type DoriLevelName, type DoriZone } from './dori';
	import { groundGridStep, nearBlindArea, type Coverage } from './geometry';

	let { model, framing, panel, readings, zones, highlightedDori, recordingWidth, showDori = $bindable() }: {
		model: Coverage | null; framing: Coverage | null; panel: Snippet; readings: Snippet; zones: DoriZone[];
		highlightedDori: DoriLevelName | null; recordingWidth: number | null; showDori: boolean;
	} = $props();
	const doriAvailable = $derived(recordingWidth !== null);
	let canvas: HTMLCanvasElement;
	let overlay: HTMLCanvasElement;
	let preview = $state<HTMLCanvasElement>();
	let visible = $state(true);
	let view = $state<View>('orbit');
	let panMode = $state(false);
	let panDrag = $state<{ id: number; x: number; y: number } | null>(null);
	let objects = $state(false);
	let dockWidth = $state(0);
	let layerMenu: HTMLDetailsElement;
	const views = ['orbit', 'top', 'side'] as const;

	function chooseView(next: View) {
		if (placing) cancelPlacement();
		stopPan();
		view = next;
		viewer?.setView(next);
	}

	function fitToView() {
		stopPan();
		viewer?.fitCurrentView();
	}

	function stopPan() {
		if (panDrag && canvas.hasPointerCapture(panDrag.id)) canvas.releasePointerCapture(panDrag.id);
		panDrag = null;
		panMode = false;
	}

	function beginPan(event: PointerEvent) {
		if (panDrag) {
			event.stopImmediatePropagation();
			return;
		}
		if (!ready || !model || placing || !event.isPrimary || event.button !== 0 || !(panMode || event.shiftKey)) return;
		event.stopImmediatePropagation();
		event.preventDefault();
		canvas.focus({ preventScroll: true });
		canvas.setPointerCapture(event.pointerId);
		panDrag = { id: event.pointerId, x: event.clientX, y: event.clientY };
	}

	function movePan(event: PointerEvent) {
		if (!panDrag || event.pointerId !== panDrag.id) return;
		event.stopImmediatePropagation();
		viewer?.panView(event.clientX - panDrag.x, event.clientY - panDrag.y);
		panDrag.x = event.clientX;
		panDrag.y = event.clientY;
	}

	function endPan(event: PointerEvent) {
		if (event.pointerId !== panDrag?.id) return;
		event.stopImmediatePropagation();
		panDrag = null;
	}

	let viewportTop = $state(0);
	let viewportWidth = $state(0);
	let viewportHeight = $state(0);

	let layers = $state({ ...defaultLayers });
	const keys = ['dimensions', 'axis'] as const;
	let viewer = $state.raw<ReturnType<typeof createFovScene>>();
	let status = $state<'loading' | 'ready' | 'unavailable' | 'lost'>('loading');
	let unavailable = $derived(status === 'unavailable' || status === 'lost');
	let ready = $derived(status === 'ready');
	let placing = $state<ModelKind | 'move' | null>(null);
	let editor = $state.raw<EditorState>({ selection: null, dragging: false, models: [] });
	let subjectBounds = $state.raw<SubjectBounds | null>(null);
	const density = $derived(model && editor.selection && !editor.selection.dimensions
		? groundPixelDensity(model, recordingWidth, editor.selection.east, editor.selection.north) : null);
	const classification = $derived(density === null ? undefined : zones.find(zone => density! >= zone.threshold)?.level.name);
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
			stopPan();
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
		viewer?.setLayers({ ...layers, measure: layers.measure && view !== 'side' });
	});

	$effect(() => {
		viewer?.setDori(model, showDori ? zones : []);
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
		stopPan();
		addObjectsOpen = false;
		if (view === 'side') chooseView('top');
		objects = true;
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
		if (event.key === 'Escape' && (panMode || panDrag)) {
			stopPan();
			event.preventDefault();
			return;
		}
		if (panMode || event.shiftKey) {
			const dx = event.key === 'ArrowLeft' ? -40 : event.key === 'ArrowRight' ? 40 : 0;
			const dy = event.key === 'ArrowUp' ? -40 : event.key === 'ArrowDown' ? 40 : 0;
			if (dx || dy) {
				event.preventDefault();
				viewer.panView(dx, dy);
				return;
			}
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
			case 'Home': fitToView(); break;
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
<section class="workspace relative grid min-w-0 flex-1 bg-ui-bg-surface" aria-label="Three-dimensional field of view">
	<aside class="flex min-h-0 min-w-0 flex-col border-r border-ui-border-default bg-ui-bg-elevated" bind:clientWidth={dockWidth}>
		<div class="tabs grid shrink-0 grid-cols-2 border-b border-ui-border-default">
			<button type="button" aria-pressed={!objects} onclick={() => objects = false}>
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h5l2-3h4l2 3h5v14H3z"/><circle cx="12" cy="13" r="4"/></svg>Camera
			</button>
			<button type="button" aria-pressed={objects} disabled={unavailable} onclick={() => objects = true}>
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 7l10-5 10 5v10l-10 5-10-5zM2 7l10 5 10-5M12 12v10"/></svg>Objects ({editor.models.length})
			</button>
		</div>
		<div class="fields min-h-0 flex-1 overflow-y-auto overscroll-contain">
			{#if objects && !unavailable}
				<SceneModels {editor} {placing} disabled={!ready || !model}
					select={id => viewer?.editor.select(id)}
					resizeWall={(id, dimension, metres) => viewer?.editor.resizeWall(id, dimension, metres)}
					move={() => startPlacement('move')} remove={deleteSelected} clear={clearScene} />
				{#if !editor.models.length}<p class="px-4 py-2 text-sm text-ui-text-secondary">Use Add object to place a person or draw a wall.</p>{/if}
			{:else}
				{@render panel()}
			{/if}
		</div>
		{#if !unavailable}
			<CameraWindow {dockWidth} {viewportTop} {density} {classification} bind:visible bind:preview width={viewportWidth} height={viewportHeight}
				ratio={model ? imageAspect(model.optics) : 16 / 9} {ready} {model} {subjectBounds} empty={!editor.models.length} />
			{#if !visible}
				<button type="button" class={controlsClass} onclick={() => visible = true}>Show camera view</button>
			{/if}
		{/if}
	</aside>
	<div class="drawing flex min-h-0 min-w-0 flex-col">
	<div bind:offsetHeight={viewportTop} hidden={unavailable} class="toolbar flex flex-wrap items-center justify-between gap-2 border-b border-ui-border-subtle bg-ui-bg-elevated px-3 py-2">
		<div class="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
			<div class="border-r border-ui-border-default pr-3">
				<div class="view-selector inline-flex rounded-md border border-ui-border-default bg-ui-bg-subtle" role="group" aria-label="3D viewpoint">
					{#each views as mode}
						<button type="button" class="min-h-[34px] px-2.5 text-xs hover:bg-ui-interactive-hover focus-visible:-outline-offset-2" disabled={!ready} aria-pressed={view === mode}
							onclick={() => chooseView(mode)}>
							<svg viewBox="0 0 24 24" aria-hidden="true">
								<path d={mode === 'orbit' ? 'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10' : mode === 'top' ? 'M2 12l10-6 10 6-10 6z' : 'M3 20V5l18 15H3z'} />
							</svg>
							{mode === 'orbit' ? 'Orbit' : mode === 'top' ? 'Top' : 'Side'}
						</button>
					{/each}
				</div>
			</div>
			<div class="flex min-w-0 flex-wrap items-center gap-1.5" role="group" aria-label="Scene tools">
				<button type="button" class={controlsClass} aria-pressed={panMode} disabled={!ready || !model || !!placing || editor.dragging}
					title="Pan the view by dragging or using the arrow keys. Shift-drag also pans."
					onclick={() => { panMode = !panMode; canvas.focus({ preventScroll: true }); }}>
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4M18 8l4 4-4 4"/></svg>Pan
				</button>
				<button type="button" class={controlsClass} aria-pressed={layers.measure && view !== 'side'} disabled={!ready || view === 'side'}
					title="Measure ground distance in Orbit or Top" onclick={() => layers.measure = !layers.measure}>
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 16L16 2l6 6L8 22zM6 12l3 3m1-7 3 3m1-7 3 3"/></svg>Measure
				</button>
				<details class="relative" bind:this={layerMenu} onfocusout={event => {
					if (!event.currentTarget.contains(event.relatedTarget as Node | null)) layerMenu.open = false;
				}}>
					<summary class={controlsClass}>
						<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5"/></svg>Layers ▾
					</summary>
					<div class="layer-options absolute top-full z-20 mt-1 grid w-52 gap-3 rounded-lg border border-ui-border-default bg-ui-bg-elevated p-3 text-xs shadow-lg">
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
				</details>
				<div class="relative" onfocusout={event => {
					if (!event.currentTarget.contains(event.relatedTarget as Node | null)) addObjectsOpen = false;
				}}>
					<button type="button" bind:this={addObjectsButton} class="add {controlsClass}"
						disabled={!ready || !model || !!placing || editor.dragging}
						aria-expanded={addObjectsOpen} aria-controls={addObjectsId}
						onclick={() => addObjectsOpen = !addObjectsOpen} onkeydown={dismissAddObjects}>
						+ Add object <span aria-hidden="true">▾</span>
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
		</div>
		{#if placing}
			<span role="status" class="text-xs">
				{placing === 'wall' ? 'Pick two ground points to draw a wall.' : placing === 'move' ? 'Pick a new ground position.' : 'Pick a ground position for the person.'}
				Use arrows and Enter for keyboard placement.
			</span>
			<button type="button" class={controlsClass} onclick={cancelPlacement}>Cancel placement</button>
		{/if}
		<div class="flex gap-1.5" role="group" aria-label="3D zoom">
			<button type="button" class={controlsClass} aria-label="Fit to view" title="Fit to view (Home)" disabled={!ready || !model || !!placing || editor.dragging} onclick={fitToView}>
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3H3v6M15 3h6v6M21 15v6h-6M3 15v6h6M8 8h8v8H8z"/></svg>Fit
			</button>
			<button type="button" class={controlsClass} aria-label="Zoom out" disabled={!ready} onclick={() => viewer?.zoomView(1.25)}>−</button>
			<button type="button" class={controlsClass} aria-label="Zoom in" disabled={!ready} onclick={() => viewer?.zoomView(0.8)}>+</button>
		</div>
	</div>
		<div class="viewport relative flex-1" hidden={unavailable} bind:clientWidth={viewportWidth} bind:clientHeight={viewportHeight}>
			<canvas bind:this={canvas} class="block h-full w-full focus-visible:-outline-offset-3" class:cursor-crosshair={placing} class:invisible={!ready || !model}
				class:cursor-grab={panMode && !panDrag} class:cursor-grabbing={!!panDrag}
				onpointerdowncapture={beginPan} onpointermovecapture={movePan} onpointerupcapture={endPan}
				onpointercancelcapture={endPan} onlostpointercapture={endPan}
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
		</div>
	<div hidden={unavailable} id={guideId} class="flex flex-wrap gap-x-4 gap-y-1 border-t border-ui-border-subtle px-3 py-2 text-xs text-ui-text-secondary">
		{#if !placing}
			{#if panMode}
				<span>Drag or use arrow keys to pan · Esc to exit</span>
			{:else}
				<span>{view === 'side' ? 'Use Top or Orbit to position objects.' : view === 'orbit' ? 'Drag to orbit · Drag objects to move' : 'North up · Drag objects to move'} · Shift-drag to pan</span>
			{/if}
			{#if layers.measure && view !== 'side'}<span>Hover or tap to measure from the mount. Press Esc to clear.</span>{/if}
		{/if}
		{#if gridStep && view !== 'side'}<span>{Number(gridStep.toPrecision(4))} m per grid cell</span>{/if}
		<span class="flex items-center gap-1.5"><span class="size-2.5 rounded-sm bg-ui-info"></span>Upper plane</span>
		<span class="flex items-center gap-1.5"><span class="size-2.5 rounded-sm bg-ui-warning"></span>Lower plane</span>
		<span class="flex items-center gap-1.5"><span class="size-2.5 rounded-sm bg-ui-success"></span>Ground footprint</span>
		{#if model && nearBlindArea(model)}
			<span class="flex items-center gap-1.5"><span class="w-4 border-t-2 border-dashed border-ui-error"></span>Near blind area</span>
		{/if}
		{#if model && model.target.heightM > 0}
			<span class="flex items-center gap-1.5"><span class:border-dashed={!model.topRayHitsGround} class="w-4 border-t-2 border-ui-info"></span>{model.topRayHitsGround ? 'Top ray to ground' : 'Top ray past target'}</span>
		{/if}
		{#if layers.axis}
			<span class="flex items-center gap-1.5"><span class="w-4 border-t-2 border-dashed border-ui-text-primary"></span>Optical axis</span>
		{/if}
	</div>
	{@render readings()}
	</div>
</section>

<style>
	.viewport { min-height: 300px; }
	.viewport > canvas { position: absolute; inset: 0; }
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
	.workspace { grid-template-columns: clamp(19rem, 22vw, 23rem) minmax(0, 1fr); }
	.tabs button, .toolbar :is(button, summary) {
		display: inline-flex; align-items: center; justify-content: center; gap: 7px;
		cursor: pointer; font-weight: 650;
	}
	.tabs button { font-size: 14px; padding: 13px 0; border-bottom: 2px solid transparent; }
	.tabs button[aria-pressed=true] { border-color: var(--color-primary); color: var(--color-primary); }
	.tabs svg, .toolbar svg { width: 17px; height: 17px; stroke: currentColor; fill: none; stroke-width: 1.7; stroke-linejoin: round; }
	.toolbar [aria-pressed=true] { background: var(--color-interactive-hover); color: var(--color-primary); border-color: var(--color-selected-border); }
	.view-selector button + button { border-left: 1px solid var(--color-border-default); }
	.view-selector button:first-child { border-radius: 5px 0 0 5px; }
	.view-selector button:last-child { border-radius: 0 5px 5px 0; }
	.toolbar .view-selector button[aria-pressed=true] { background: var(--color-primary); color: var(--color-on-primary); }
	.toolbar .add { background: var(--color-primary); color: var(--color-on-primary); }
	.toolbar .add:hover { background: var(--color-primary-hover); }
	.toolbar button:disabled { opacity: .6; cursor: default; }
	.layer-options { right: 0; }
	@media (min-width: 900px) and (min-height: 680px) {
		.workspace { height: calc(100dvh - 51px); flex: none; }
	}
	@media (max-width: 899px) {
		.workspace { grid-template-columns: minmax(0, 1fr); }
		.drawing { grid-row: 1; }
		.viewport { min-height: 45dvh; }
		aside { border-top: 1px solid var(--color-border-default); }
		.toolbar { position: relative; }
		.toolbar details { position: static; }
		.layer-options { right: 12px; }
	}
</style>
