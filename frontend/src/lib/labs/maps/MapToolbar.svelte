<script module lang="ts">
	export type Panel = 'elements' | 'properties';
</script>

<script lang="ts">
	let { elementsOpen, propertiesOpen, placing, onToggle }: {
		elementsOpen: boolean;
		propertiesOpen: boolean;
		placing: boolean;
		onToggle: (panel: Panel) => void;
	} = $props();

	const controls = [
		{ panel: 'elements', label: 'Elements' },
		{ panel: 'properties', label: 'Properties' }
	] as const;
</script>

<div class="absolute inset-x-0 bottom-0 z-10 flex h-12 items-center justify-between gap-2 border-t border-ui-border-default bg-ui-bg-elevated px-2.5" role="group" aria-label="Map panels">
	{#each controls as { panel, label } (panel)}
		{@const open = panel === 'elements' ? elementsOpen : propertiesOpen}
		<button
			type="button"
			class="flex min-h-9 items-center gap-2 rounded-md border px-3 text-sm font-bold enabled:cursor-pointer disabled:text-ui-disabled-text {open ? 'border-ui-selected-border bg-ui-selected-bg text-ui-text-primary' : 'border-ui-border-default text-ui-text-secondary enabled:hover:bg-ui-interactive-hover'}"
			aria-expanded={open}
			aria-controls={open ? `map-panel-${panel}` : undefined}
			disabled={placing}
			onclick={() => onToggle(panel)}
		>
			{label}
			<span class="size-1.5 -translate-y-px rotate-45 border-current {open ? 'border-r border-b' : 'border-t border-l'}" aria-hidden="true"></span>
		</button>
	{/each}
</div>
