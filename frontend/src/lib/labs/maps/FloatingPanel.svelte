<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Panel } from './MapToolbar.svelte';

	let { panel, title, onClose, children }: {
		panel: Panel;
		title: string;
		onClose: () => void;
		children: Snippet;
	} = $props();
</script>

<section
	id={`map-panel-${panel}`}
	aria-labelledby={`map-panel-title-${panel}`}
	class="absolute inset-x-2.5 bottom-15 z-10 flex max-h-[calc(100%-5rem)] min-h-0 flex-col overflow-hidden rounded-lg border border-ui-border-default bg-ui-bg-elevated shadow-lg sm:inset-x-auto sm:w-66 {panel === 'elements' ? 'sm:top-3 sm:left-3 sm:max-h-none' : 'sm:right-3'}"
>
	<header class="flex shrink-0 items-center justify-between gap-3 border-b border-ui-border-subtle px-3 py-2.5">
		<h2 id={`map-panel-title-${panel}`} class="text-sm font-bold">{title}</h2>
		<button type="button" class="grid size-7 cursor-pointer place-items-center rounded-md text-xl leading-none text-ui-text-secondary hover:bg-ui-interactive-hover" aria-label={`Close ${title}`} onclick={onClose}>
			<span aria-hidden="true">×</span>
		</button>
	</header>
	<div class="min-h-0 overflow-y-auto overscroll-contain p-3">
		{@render children()}
	</div>
</section>
