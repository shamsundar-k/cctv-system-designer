<script lang="ts">
	import type { MapElement } from './mock-project';

	let { elements, selectedId, onSelect, onAddCamera }: {
		elements: MapElement[];
		selectedId: string | null;
		onSelect: (id: string) => void;
		onAddCamera: () => void;
	} = $props();
</script>

<button type="button" class="mb-3 flex min-h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-ui-border-default bg-ui-bg-surface px-3 text-sm font-bold text-ui-text-link hover:bg-ui-interactive-hover" onclick={onAddCamera}>
	<span aria-hidden="true" class="text-lg leading-none">+</span> Add camera
</button>

<ul class="grid gap-1.5" aria-label="Placed elements">
	{#each elements as element (element.id)}
		{@const selected = selectedId === element.id}
		<li>
			<button type="button" aria-pressed={selected} onclick={() => onSelect(element.id)} class="flex w-full cursor-pointer items-center gap-2.5 rounded-md border px-2.5 py-2 text-left {selected ? 'border-ui-selected-border bg-ui-selected-bg' : 'border-transparent hover:bg-ui-interactive-hover'}">
				<span class="grid size-7 shrink-0 place-items-center rounded-md bg-ui-bg-subtle text-ui-text-link" aria-hidden="true">
					<span class="size-2.5 {element.type === 'camera' ? 'rounded-full bg-current' : 'rounded-xs border-2 border-current'}"></span>
				</span>
				<span class="min-w-0">
					<span class="block truncate text-sm font-semibold">{element.name}</span>
					<span class="block text-xs text-ui-text-secondary">{element.type === 'camera' ? 'Camera' : 'Zone'}</span>
				</span>
			</button>
		</li>
	{/each}
</ul>
