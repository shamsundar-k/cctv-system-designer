<script lang="ts">
	import { PUBLIC_MAP_STYLE_URL } from '$app/env/public';
	import MapEditorLab from '#lib/labs/maps/MapEditorLab.svelte';
</script>

<svelte:head>
	<title>Maps lab — CCTV Designer</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

{#if PUBLIC_MAP_STYLE_URL}
	<MapEditorLab style={PUBLIC_MAP_STYLE_URL} />
{:else}
	<header class="mb-2 flex items-center justify-between gap-3 px-1">
		<h1 class="text-sm font-semibold">Maps</h1>
		<a class="py-1 text-sm font-semibold text-ui-text-link" href="/admin/lab" aria-label="Back to development labs">
			← Labs
		</a>
	</header>
	<p class="px-1 text-sm text-ui-text-secondary">Set <code>PUBLIC_MAP_STYLE_URL</code> to load the map.</p>
{/if}
