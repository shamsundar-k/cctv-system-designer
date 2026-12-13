<script module lang="ts">
	export type Panel = 'elements' | 'properties';
	export type MapTool = 'select' | 'camera' | 'line' | 'polygon' | 'measure';
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	let { elementsOpen, propertiesOpen, mapReady, active, measureOpen, onTool, onToggle, children }: {
		elementsOpen: boolean;
		propertiesOpen: boolean;
		mapReady: boolean;
		active: MapTool;
		measureOpen: boolean;
		onTool: (tool: MapTool) => void;
		onToggle: (panel: Panel) => void;
		children: Snippet;
	} = $props();

	const tools = [
		{ id: 'select', label: 'Select', path: 'M4 3l15 9-7 1-3 7-5-17z' },
		{ id: 'camera', label: 'Place camera', path: 'M3 5h12v9H3z M15 8l5-3v9l-5-3 M6 14l-3 4 M16 19h6 M19 16v6' },
		{ id: 'line', label: 'Draw line', path: 'M5 17l5-9 4 4 5-6 M3 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0 M17 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0' },
		{ id: 'polygon', label: 'Draw polygon', path: 'M3 9l8-6 9 4 1 10-10 4-8-5z' },
		{ id: 'measure', label: 'Measure', path: 'M2 15L15 2l7 7L9 22z M6 11l3 3 M9 8l2 2 M12 5l3 3' }
	] as const;
	const surface = 'rounded-xl border border-ui-border-default bg-ui-bg-elevated text-ui-text-primary shadow-md';
	const tooltip = 'pointer-events-none absolute bottom-full left-1/2 mb-2 hidden w-max -translate-x-1/2 rounded bg-ui-primary px-2 py-1 text-xs font-semibold text-ui-on-primary group-hover:block group-focus-within:block';
</script>

<div class="pointer-events-none absolute inset-x-0 bottom-2 z-20 grid grid-cols-[1fr_auto_1fr] items-end gap-1 px-2 sm:bottom-3 sm:gap-2 sm:px-3">
	{#each ['elements', 'properties'] as panel, index}
		{@const open = index === 0 ? elementsOpen : propertiesOpen}
		{@const label = index === 0 ? 'Project elements' : 'Properties'}
		<div class="group pointer-events-auto relative {index === 0 ? 'col-start-1 justify-self-start' : 'col-start-3 justify-self-end'} row-start-1">
			<button type="button" aria-label={label} aria-controls={open ? `map-panel-${panel}` : undefined} aria-expanded={open}
				class="{surface} grid size-9 cursor-pointer place-items-center hover:bg-ui-interactive-hover aria-expanded:bg-ui-selected-bg sm:size-10"
				onclick={() => onToggle(index === 0 ? 'elements' : 'properties')}>
				<svg aria-hidden="true" class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
					<path d={index === 0 ? 'M3 6l9-4 9 4-9 4z M3 12l9 4 9-4 M3 18l9 4 9-4' : 'M4 6h16 M4 12h16 M4 18h16 M8 4v4 M15 10v4 M10 16v4'} />
				</svg>
			</button>
			<span aria-hidden="true" class="{tooltip} {index === 0 ? 'left-0 translate-x-0' : 'right-0 left-auto translate-x-0'}">{label}</span>
		</div>
	{/each}
	<div class="relative col-start-2 row-start-1 {elementsOpen && !propertiesOpen ? 'sm:translate-x-[min(8.25rem,12vw)]' : ''}">
		{@render children()}
		<div class="{surface} pointer-events-auto flex items-center gap-1 p-1" role="group" aria-label="Map tools">
			{#each tools as tool (tool.id)}
				<div class="group relative {tool.id === 'measure' ? 'ml-0.5 border-l border-ui-border-subtle pl-1' : ''}">
					<button type="button" aria-label={tool.label} aria-pressed={tool.id === 'measure' ? undefined : active === tool.id}
						aria-expanded={tool.id === 'measure' ? measureOpen : undefined} aria-controls={tool.id === 'measure' && measureOpen ? 'map-measure-modes' : undefined}
						disabled={!mapReady}
						class="grid size-8 place-items-center rounded-lg border border-transparent enabled:cursor-pointer enabled:hover:bg-ui-interactive-hover disabled:text-ui-disabled-text sm:size-10 {active === tool.id || (tool.id === 'measure' && measureOpen) ? 'border-ui-selected-border bg-ui-selected-bg' : ''}"
						onclick={() => onTool(tool.id)}>
						<svg aria-hidden="true" class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d={tool.path} /></svg>
					</button>
					{#if active === 'select' && !measureOpen}<span aria-hidden="true" class={tooltip}>{tool.label}</span>{/if}
				</div>
			{/each}
		</div>
	</div>
</div>
