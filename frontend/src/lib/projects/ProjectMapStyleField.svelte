<script lang="ts">
	import { PROJECT_MAP_STYLES, type ProjectMapStyle } from './project-map-style';

	let { value = $bindable(), error }: { value: ProjectMapStyle; error?: string } = $props();
</script>

<label class="grid gap-2 text-sm font-semibold">
	Map style
	<select name="mapStyle" bind:value
		aria-invalid={error ? 'true' : undefined} aria-describedby={error ? 'project-map-style-error' : undefined}
		class="min-h-[44px] w-full rounded-lg border border-ui-border-default bg-ui-bg-surface px-3 py-2 text-ui-text-primary">
		{#each PROJECT_MAP_STYLES as style (style.id)}
			<option value={style.id}>{style.label}</option>
		{/each}
	</select>
	{#if error}<span id="project-map-style-error" class="text-ui-error">{error}</span>{/if}
</label>
