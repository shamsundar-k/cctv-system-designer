<script lang="ts">
	import type { EditorState } from './people-editor';

	let { editor, disabled, placing, select, add, move, remove, cancel }: {
		editor: EditorState;
		disabled: boolean;
		placing: 'add' | 'move' | null;
		select: (id: number) => void;
		add: () => void;
		move: () => void;
		remove: () => void;
		cancel: () => void;
	} = $props();

	let open = $state(true);
	const fieldsId = $props.id();
	const button = 'min-h-9 rounded-md border border-ui-border-default px-2 text-xs font-semibold hover:bg-ui-interactive-hover disabled:text-ui-disabled-text disabled:bg-ui-disabled-bg';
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
			<span class="text-xs font-semibold text-ui-text-secondary tabular-nums">({editor.ids.length})</span>
		</button>
	</h2>
	<div id={fieldsId} hidden={!open}>
		<div class="grid gap-2 border-t border-ui-border-subtle p-3">
			<button type="button" class={button} disabled={disabled || editor.dragging}
				onclick={placing ? cancel : add}>{placing ? 'Cancel placement' : '+ Add person'}</button>
			{#if editor.ids.length}
				<div class="flex flex-wrap items-center gap-1.5">
					<select aria-label="Selected model" disabled={disabled || !!placing || editor.dragging}
						class="min-h-9 min-w-24 flex-1 rounded-md border border-ui-border-default bg-ui-bg-surface px-1.5 text-xs font-semibold"
						value={editor.selection?.id ?? 0} onchange={event => select(Number(event.currentTarget.value))}>
						<option value={0}>Select model</option>
						{#each editor.ids as id (id)}
							<option value={id}>Person {id}</option>
						{/each}
					</select>
					<button type="button" class={button} disabled={disabled || !!placing || !editor.selection || editor.dragging} onclick={move}>Move</button>
					<button type="button" class={button} disabled={disabled || !!placing || !editor.selection || editor.dragging} onclick={remove}>Delete</button>
				</div>
			{/if}
		</div>
	</div>
</section>
