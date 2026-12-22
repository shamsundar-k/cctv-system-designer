<script lang="ts">
	import type { EditorState, ModelKind } from './people-editor';
	import { minimumWallDimension, type WallDimension } from './reference-wall';

	let { editor, disabled, placing, select, resizeWall, move, remove, clear }: {
		editor: EditorState;
		disabled: boolean;
		placing: ModelKind | 'move' | null;
		select: (id: number) => void;
		resizeWall: (id: number, dimension: WallDimension, metres: number) => void;
		move: () => void;
		remove: () => void;
		clear: () => void;
	} = $props();

	let open = $state(true);
	const fieldsId = $props.id();
	const button = 'min-h-9 rounded-md border border-ui-border-default px-2 text-xs font-semibold hover:bg-ui-interactive-hover disabled:text-ui-disabled-text disabled:bg-ui-disabled-bg';
	const wallFields = [
		{ key: 'length', label: 'Length' },
		{ key: 'height', label: 'Height' },
		{ key: 'thickness', label: 'Thickness' }
	] as const;
</script>

<section aria-label="Scene models" class="pointer-events-auto shrink-0 rounded-lg border border-ui-border-default bg-ui-bg-elevated shadow-md">
	<h2 class="px-2 py-1">
		<button type="button" aria-expanded={open} aria-controls={fieldsId}
			class="flex min-h-9 items-center gap-2 rounded-md px-2 text-sm font-bold hover:bg-ui-interactive-hover"
			onclick={() => open = !open}>
			<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
				<path d={open ? 'M3 10l5-5 5 5' : 'M3 6l5 5 5-5'} />
			</svg>
			Scene models
			<span class="text-xs font-semibold text-ui-text-secondary tabular-nums">({editor.models.length})</span>
		</button>
	</h2>
	<div id={fieldsId} hidden={!open}>
		<div class="grid gap-2 border-t border-ui-border-subtle p-3">
			<button type="button" class={button} disabled={disabled || !editor.models.length || editor.dragging}
				onclick={clear}>Clear scene</button>
			{#if editor.models.length}
				<div class="flex flex-wrap items-center gap-1.5">
					<select aria-label="Selected model" disabled={disabled || !!placing || editor.dragging}
						class="min-h-9 min-w-24 flex-1 rounded-md border border-ui-border-default bg-ui-bg-surface px-1.5 text-xs font-semibold"
						value={editor.selection?.id ?? 0} onchange={event => select(Number(event.currentTarget.value))}>
						<option value={0}>Select model</option>
						{#each editor.models as { id, kind } (id)}
							<option value={id}>{kind === 'wall' ? 'Wall' : 'Person'} {id}</option>
						{/each}
					</select>
					<button type="button" class={button} disabled={disabled || !!placing || !editor.selection || editor.dragging} onclick={move}>Move</button>
					<button type="button" class={button} disabled={disabled || !!placing || !editor.selection || editor.dragging} onclick={remove}>Delete</button>
				</div>
			{/if}
			{#if editor.selection?.dimensions}
				{@const { id, dimensions } = editor.selection}
				{#key id}
					<fieldset class="grid min-w-0 grid-cols-3 gap-1.5" disabled={disabled || !!placing || editor.dragging}>
						<legend class="mb-1 text-xs font-semibold">Wall dimensions (m)</legend>
						{#each wallFields as { key, label }}
							<label class="grid min-w-0 gap-1 text-xs">
								{label}
								<input type="number" min={minimumWallDimension} step="any" required
									class="min-h-9 w-full min-w-0 rounded-md border border-ui-border-default bg-ui-bg-surface px-1.5 invalid:border-ui-error"
									value={Number(dimensions[key].toFixed(3))}
									onchange={event => {
										const input = event.currentTarget;
										if (input.reportValidity()) resizeWall(id, key, input.valueAsNumber);
									}} />
							</label>
						{/each}
					</fieldset>
				{/key}
			{/if}
		</div>
	</div>
</section>
