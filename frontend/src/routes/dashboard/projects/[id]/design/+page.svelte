<script lang="ts">
	import { PUBLIC_MAP_STYLE_URL } from '$app/env/public';
	import type { Map as MapLibreMap } from 'maplibre-gl';
	import MapWorkspaceStage from '#lib/maps/MapWorkspaceStage.svelte';
	import { projectMapStyleUrl } from '#lib/projects/project-map-style.ts';
	import { PROJECT_MAP_ZOOM } from '#lib/projects/project.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const style = $derived(projectMapStyleUrl(PUBLIC_MAP_STYLE_URL, data.project.mapStyle));
	const mapKey = $derived(`${data.project.id}:${style}`);
	let mapState = $state<{ key: string; status: 'ready' | 'error' }>();
	const mapStatus = $derived(mapState?.key === mapKey ? mapState.status : 'loading');

	function mapUnavailable() {
		if (mapStatus !== 'ready') mapState = { key: mapKey, status: 'error' };
	}

	function connectMap(map: MapLibreMap) {
		const key = mapKey;
		const loaded = () => { mapState = { key, status: 'ready' }; };
		map.once('load', loaded);
		map.on('error', mapUnavailable);
		return () => {
			map.off('load', loaded);
			map.off('error', mapUnavailable);
		};
	}
</script>

<svelte:head><title>Camera layout · {data.project.name} — CCTV Designer</title></svelte:head>

<main class="flex h-dvh flex-col px-3 pt-2 pb-3">
	<div class="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-ui-border-default bg-ui-bg-elevated">
		<header class="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-ui-border-default bg-ui-bg-elevated px-3 py-2.5 sm:px-4">
			<div class="min-w-0 flex-1">
				<h1 class="truncate text-sm font-bold sm:text-base">{data.project.name}</h1>
				<p class="text-xs text-ui-text-secondary">Camera layout</p>
			</div>
			<a href={`/dashboard/projects/${data.project.id}`} class="inline-flex min-h-[44px] shrink-0 items-center rounded-md border border-ui-border-default px-3 text-sm font-semibold text-ui-text-link hover:bg-ui-interactive-hover">
				Back to project
			</a>
		</header>

		{#key mapKey}
			<MapWorkspaceStage {style} center={[data.project.longitude, data.project.latitude]}
				zoom={PROJECT_MAP_ZOOM} onMapReady={connectMap} onInitializationError={mapUnavailable}>
				{#if !style || mapStatus !== 'ready'}
					<p role="status" class="pointer-events-none absolute top-3 left-3 z-10 max-w-[calc(100%-4rem)] rounded-lg border border-ui-border-default bg-ui-bg-elevated px-3 py-2 text-sm">
						{#if !style}
							The configured map style is unavailable.
						{:else if mapStatus === 'error'}
							The map could not load. Reload the page to try again.
						{:else}
							Loading map…
						{/if}
					</p>
				{/if}
			</MapWorkspaceStage>
		{/key}
	</div>
</main>
