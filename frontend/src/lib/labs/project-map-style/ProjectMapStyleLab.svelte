<script lang="ts">
	import ProjectCenterPicker from '#lib/projects/ProjectCenterPicker.svelte';
	import ProjectMapStyleField from '#lib/projects/ProjectMapStyleField.svelte';
	import { DEFAULT_PROJECT_MAP_STYLE, PROJECT_MAP_STYLES, projectMapStyleUrl, type ProjectMapStyle } from '#lib/projects/project-map-style.ts';

	let { style }: { style?: string } = $props();
	let selected = $state<ProjectMapStyle>(DEFAULT_PROJECT_MAP_STYLE);
	let saved = $state<ProjectMapStyle>(DEFAULT_PROJECT_MAP_STYLE);
	let center = $state({ longitude: 77.595, latitude: 12.972 });
	const previewStyle = $derived(projectMapStyleUrl(style, selected));
	const savedLabel = $derived(PROJECT_MAP_STYLES.find(({ id }) => id === saved)?.label);
</script>

<section class="grid max-w-3xl gap-4 rounded-xl border border-ui-border-default bg-ui-bg-elevated p-4 sm:p-6">
	<p class="text-sm text-ui-text-secondary">Simulated settings for a sample project. Reloading resets the lab.</p>
	<ProjectMapStyleField bind:value={selected} />
	{#if previewStyle}
		<ProjectCenterPicker style={previewStyle} {center} onSelect={(point) => { center = point; }} />
	{:else}
		<p role="status" class="text-sm text-ui-text-secondary">Set <code>PUBLIC_MAP_STYLE_URL</code> to preview the map.</p>
	{/if}
	<div class="flex flex-wrap items-center gap-3">
		<button type="button" onclick={() => { saved = selected; }} disabled={saved === selected}
			class="min-h-[44px] rounded-lg bg-ui-primary px-4 font-semibold text-ui-on-primary hover:bg-ui-primary-hover disabled:bg-ui-disabled-bg disabled:text-ui-disabled-text">Simulate save</button>
		<button type="button" onclick={() => { selected = saved; }} disabled={saved === selected}
			class="min-h-[44px] px-2 font-semibold text-ui-text-link hover:underline disabled:text-ui-disabled-text">Reset selection</button>
		<p role="status" class="text-sm text-ui-text-secondary">Saved style is {savedLabel}.</p>
	</div>
</section>
