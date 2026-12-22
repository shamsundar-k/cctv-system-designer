<script lang="ts">
	import { onMount } from 'svelte';
	import { cameraDistanceMarks } from './camera-view';
	import { fitCameraImage, previewFrameAspect, readPlacement, windowBounds, type Placement, type WindowMode } from './camera-window';
	import type { Coverage } from './geometry';
	import type { SubjectBounds } from './subject-bounds';

	let { visible = $bindable(), preview = $bindable(), width, height, ratio, ready, model, subjectBounds, empty }: {
		visible: boolean; preview: HTMLCanvasElement | undefined;
		width: number; height: number; ratio: number; ready: boolean; model: Coverage | null;
		subjectBounds: SubjectBounds | null; empty: boolean;
	} = $props();

	const key = 'camera-fov.window.v1';
	const id = $props.id();
	let placement = $state<Placement>({});
	let mode = $state<WindowMode>('floating');
	let loaded = $state(false);
	let showDistances = $state(false);
	let showCrosshair = $state(false);
	const expanded = $derived(mode !== 'collapsed');
	const maximized = $derived(mode === 'maximized');
	const box = $derived(windowBounds(placement, mode, width, height));
	const image = $derived(fitCameraImage(box, ratio));
	const control = 'grid size-9 shrink-0 place-items-center rounded-md hover:bg-ui-interactive-hover';
	const overlayControl = 'grid size-8 shrink-0 place-items-center rounded-md hover:bg-ui-interactive-hover aria-pressed:bg-ui-interactive-hover aria-pressed:text-ui-primary disabled:opacity-50';
	const distanceMarks = $derived(showDistances && model && expanded ? cameraDistanceMarks(model, image.height) : []);
	const distanceFormat = new Intl.NumberFormat('en', { maximumSignificantDigits: 4 });
	type Action = 'move' | 'left' | 'right';
	let drag: { pointer: number; x: number; y: number; box: typeof box; action: Action } | undefined;
	let moved = false;

	onMount(() => {
		try {
			({ placement, mode, visible } = readPlacement(sessionStorage.getItem(key)));
		} catch { /* Storage can be disabled. */ }
		loaded = true;
	});

	$effect(() => {
		if (!loaded) return;
		const data = JSON.stringify({ placement, mode, visible });
		try { sessionStorage.setItem(key, data); } catch { /* Keep controls usable without storage. */ }
	});

	function adjust(start: typeof box, action: Action, dx: number, dy: number) {
		if (maximized) return;
		const { left, top, width: original } = start;
		if (action === 'move') {
			const next = windowBounds({ left: left + dx, top: top + dy, width: original }, mode, width, height);
			placement = { left: next.left, top: next.top, width: original };
			return;
		}
		const fromLeft = action === 'left';
		const delta = Math.abs(dx) >= Math.abs(dy) ? (fromLeft ? -dx : dx) : dy * previewFrameAspect;
		const available = fromLeft ? left + original + 8 : width - left + 8;
		const next = windowBounds({ width: original + delta }, mode, available, height - top + 8);
		placement = { left: fromLeft ? left + original - next.width : left, top, width: next.width };
	}

	function begin(event: PointerEvent, action: Action) {
		if (maximized || event.button !== 0 || drag) return;
		moved = false;
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY, box, action };
	}

	function move(event: PointerEvent) {
		if (!drag || event.pointerId !== drag.pointer) return;
		const dx = event.clientX - drag.x;
		const dy = event.clientY - drag.y;
		if (!moved && Math.hypot(dx, dy) < 4) return;
		moved = true;
		adjust(drag.box, drag.action, dx, dy);
	}

	function end(event: PointerEvent) {
		if (drag?.pointer === event.pointerId) drag = undefined;
	}

	function arrows(event: KeyboardEvent, action: Action) {
		if (maximized) return;
		const dx = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
		const dy = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
		if (!dx && !dy) return;
		event.preventDefault();
		adjust(box, action, dx * 12, dy * 12);
	}
</script>

{#if visible}
	<section aria-label="Camera view" class="camera-view absolute z-10 flex flex-col overflow-hidden rounded-lg border border-ui-text-secondary bg-ui-bg-elevated shadow-md ring-1 ring-ui-text-secondary"
		style:left={box.left + 'px'} style:top={box.top + 'px'} style:width={box.width + 'px'} style:height={box.height + 'px'}>
		<div class="flex h-[44px] shrink-0 items-center px-1">
			<button type="button" aria-expanded={expanded} aria-controls={id} title="Click to collapse or expand. Drag or use arrow keys to move."
				class="flex h-full min-w-0 flex-1 touch-none select-none items-center gap-1.5 rounded-md px-1 text-sm font-bold hover:bg-ui-interactive-hover"
				class:cursor-move={!maximized} onpointerdown={e => begin(e, 'move')} onpointermove={move}
				onlostpointercapture={end} onkeydown={e => arrows(e, 'move')}
				onclick={e => { if (!e.detail || !moved || maximized) mode = expanded ? 'collapsed' : 'floating'; }}>
				<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
					<path d={expanded ? 'M3 10l5-5 5 5' : 'M3 6l5 5 5-5'} />
				</svg>
				<span class="truncate">Camera view</span>
				{#if box.width > 395}<span class="ml-auto text-xs font-normal text-ui-text-secondary">Simulated</span>{/if}
			</button>
			{#if expanded}
				<button type="button" class={overlayControl} aria-label="Ground distance markers" aria-pressed={showDistances}
					title="Ground distance from the mount" disabled={!ready || !model} onclick={() => showDistances = !showDistances}>
					<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">
						<path d="M5 2.5h8v13H5zM5 6h4m-4 3h3m-3 3h4" />
					</svg>
				</button>
				<button type="button" class={overlayControl} aria-label="Centre crosshair" aria-pressed={showCrosshair}
					title="Centre crosshair" disabled={!ready || !model} onclick={() => showCrosshair = !showCrosshair}>
					<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">
						<circle cx="9" cy="9" r="4.5" />
						<path d="M9 1v5m0 6v5M1 9h5m6 0h5" />
					</svg>
				</button>
			{/if}
			<button type="button" class={control} aria-label={maximized ? 'Restore camera view' : 'Maximize camera view'}
				title={maximized ? 'Restore' : 'Maximize'} onclick={() => mode = maximized ? 'floating' : 'maximized'}>
				<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
					<path d={maximized ? 'M6 6H2v10h10v-4M6 6V2h10v10H6Z' : 'M3 3H15V15H3Z'} />
				</svg>
			</button>
			<button type="button" class={control} aria-label="Close camera view" title="Close" onclick={() => visible = false}>
				<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 4l10 10M14 4L4 14"/></svg>
			</button>
		</div>
		<div id={id} hidden={!expanded} class="flex-1 border-t border-ui-border-subtle bg-ui-bg-subtle">
			{#if expanded}
				<div class="relative grid h-full place-items-center">
					{#if ready && model}
						<div class="preview-image relative overflow-hidden" style:width={image.width + 'px'} style:height={image.height + 'px'}>
							<canvas bind:this={preview} class="absolute inset-0 h-full w-full" aria-label="Simulated image from the installed camera"></canvas>
							{#if subjectBounds}
								<div role="img" aria-label="Selected person outline" class="subject-bounds pointer-events-none absolute"
									style:left={subjectBounds.left * 100 + '%'} style:top={subjectBounds.top * 100 + '%'}
									style:width={subjectBounds.width * 100 + '%'} style:height={subjectBounds.height * 100 + '%'}></div>
							{/if}
							{#if distanceMarks.length}
								<div class="pointer-events-none absolute inset-0" aria-label="Ground distances from the mount">
									{#each distanceMarks as mark (mark.distance)}
										<div class="absolute left-1 flex -translate-y-1/2 items-center gap-1" style:top={mark.top * 100 + '%'}>
											<span class="rounded-sm bg-ui-bg-elevated px-1 text-xs font-semibold text-ui-text-primary tabular-nums">{distanceFormat.format(mark.distance)} m</span>
											<span aria-hidden="true" class="h-px w-2 bg-ui-text-primary shadow-[0_0_1px_1px_var(--color-bg-elevated)]"></span>
										</div>
									{/each}
								</div>
							{/if}
							{#if showCrosshair}
								<div class="crosshair pointer-events-none absolute left-1/2 top-1/2" aria-hidden="true"></div>
							{/if}
						</div>
					{/if}
					{#if !ready || !model || (empty && !showCrosshair && !distanceMarks.length)}
						<p class="absolute inset-0 grid place-items-center px-6 text-center text-xs text-ui-text-secondary">
							{!model ? 'Check camera settings.' : !ready ? 'Loading camera view…' : 'Use Add objects to place a person or wall.'}
						</p>
					{/if}
					{#if !maximized}
						{#each ['left', 'right'] as side}
							{@const action = side === 'left' ? 'left' : 'right'}
							<button type="button" aria-label={'Resize camera view from ' + side} title="Drag or use arrow keys to resize"
								class="absolute bottom-0 grid size-7 touch-none place-items-end text-ui-text-secondary"
								class:left-0={side === 'left'} class:right-0={side === 'right'}
								class:cursor-nesw-resize={side === 'left'} class:cursor-nwse-resize={side === 'right'}
								onpointerdown={e => begin(e, action)} onpointermove={move} onlostpointercapture={end} onkeydown={e => arrows(e, action)}>
								<svg class="-translate-x-1" class:-scale-x-100={side === 'left'} width="14" height="14" viewBox="0 0 14 14" stroke="currentColor" aria-hidden="true"><path d="M2 11L12 1M7 11l5-5"/></svg>
							</button>
						{/each}
					{/if}
				</div>
			{/if}
		</div>
	</section>
{/if}

<style>
	.preview-image::after {
		content: '';
		position: absolute;
		inset: 0;
		pointer-events: none;
		box-shadow: inset 0 0 0 1px var(--color-text-secondary);
	}
	.subject-bounds {
		outline: 1px solid var(--color-selected-border);
		box-shadow: 0 0 0 2px var(--color-bg-elevated);
	}
	.crosshair::before, .crosshair::after {
		content: '';
		position: absolute;
		transform: translate(-50%, -50%);
		background: var(--color-text-primary);
		box-shadow: 0 0 0 1px var(--color-bg-elevated);
	}
	.crosshair::before { width: 17px; height: 1px; }
	.crosshair::after { width: 1px; height: 17px; }
</style>
