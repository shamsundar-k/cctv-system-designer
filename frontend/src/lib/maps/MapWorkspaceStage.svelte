<script lang="ts">
	import type { Snippet } from 'svelte';
	import { AttributionControl, NavigationControl, type Map as MapLibreMap } from 'maplibre-gl';
	import Map from './Map.svelte';

	let {
		style,
		center,
		zoom,
		class: className = 'min-h-0',
		onMapReady,
		onInitializationError,
		children
	}: {
		style: string | import('maplibre-gl').StyleSpecification | undefined;
		center: [longitude: number, latitude: number];
		zoom: number;
		class?: string;
		onMapReady?: (map: MapLibreMap) => void | (() => void);
		onInitializationError?: () => void;
		children?: Snippet;
	} = $props();

	function connectMap(map: MapLibreMap) {
		map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
		map.addControl(new AttributionControl({ compact: true }), 'top-right');
		return onMapReady?.(map);
	}
</script>

<div class="relative isolate flex-1 overflow-hidden bg-ui-bg-subtle {className}">
	{#if style}
		<div class="absolute inset-0">
			<Map {style} {center} {zoom} class="min-h-0!" mapOptions={{ attributionControl: false }}
				onMapReady={connectMap} {onInitializationError} />
		</div>
	{/if}
	{@render children?.()}
</div>
