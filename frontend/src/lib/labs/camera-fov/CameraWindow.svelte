<script lang="ts">
	import { onMount } from 'svelte';
	import { readPlacement, windowBounds, type Placement, type WindowMode } from './camera-window';

	let { visible = $bindable(), preview = $bindable(), width, height, ratio, ready, valid, empty }: {
		visible: boolean; preview: HTMLCanvasElement | undefined;
		width: number; height: number; ratio: number; ready: boolean; valid: boolean; empty: boolean;
	} = $props();

	const key = 'camera-fov.window.v1';
	const id = $props.id();
	let placement = $state<Placement>({});
	let mode = $state<WindowMode>('floating');
	let loaded = $state(false);
	const expanded = $derived(mode !== 'collapsed');
	const maximized = $derived(mode === 'maximized');
	const box = $derived(windowBounds(placement, mode, width, height, ratio));
	const control = 'grid size-9 shrink-0 place-items-center rounded-md hover:bg-ui-interactive-hover';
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
			const next = windowBounds({ left: left + dx, top: top + dy, width: original }, mode, width, height, ratio);
			placement = { left: next.left, top: next.top, width: original };
			return;
		}
		const fromLeft = action === 'left';
		const delta = Math.abs(dx) >= Math.abs(dy) ? (fromLeft ? -dx : dx) : dy * ratio;
		const available = fromLeft ? left + original + 8 : width - left + 8;
		const next = windowBounds({ width: original + delta }, mode, available, height - top + 8, ratio);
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
	<section aria-label="Camera view" class="camera-view absolute z-10 flex flex-col overflow-hidden rounded-lg border border-ui-border-default bg-ui-bg-elevated shadow-md"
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
				Camera view
				{#if box.width > 330}<span class="ml-auto text-xs font-normal text-ui-text-secondary">Simulated</span>{/if}
			</button>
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
					{#if ready && valid}
						<div class="relative" style:aspect-ratio={ratio} style:width={box.imageWidth + 'px'}>
							<canvas bind:this={preview} class="absolute inset-0 h-full w-full" aria-label="Simulated image from the installed camera"></canvas>
						</div>
					{/if}
					{#if !ready || !valid || empty}
						<p class="absolute inset-0 grid place-items-center px-6 text-center text-xs text-ui-text-secondary">
							{!valid ? 'Check camera settings.' : !ready ? 'Loading camera view…' : 'Add a person in Scene models to see them here.'}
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
