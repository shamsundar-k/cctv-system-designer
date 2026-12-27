<script lang="ts">
	import { PUBLIC_MAP_STYLE_URL } from '$app/env/public';
	import Map from '#lib/maps/Map.svelte';
	import { mockProject } from '#lib/labs/maps/mock-project.ts';
</script>

<svelte:head>
	<title>Maps lab — CCTV Designer</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

{#if PUBLIC_MAP_STYLE_URL}
	<Map style={PUBLIC_MAP_STYLE_URL} center={mockProject.center} zoom={mockProject.zoom} class="h-dvh! min-h-0!" />
{:else}
	<p class="p-4 text-sm text-ui-text-secondary">Set <code>PUBLIC_MAP_STYLE_URL</code> to load the map.</p>
{/if}
