<script lang="ts">
	import { Marker, NavigationControl, type Map as MapInstance, type MapMouseEvent } from 'maplibre-gl';
	import Map from '#lib/labs/maps/Map.svelte';
	import { MAX_MAP_LATITUDE, PROJECT_MAP_ZOOM, type ProjectCenter } from './project';

	let { style, center, onSelect }: {
		style: string;
		center: ProjectCenter | null;
		onSelect: (center: ProjectCenter) => void;
	} = $props();

	let map = $state.raw<MapInstance | null>(null);
	let mapReady = $state(false);
	let mapError = $state(false);
	let marker: Marker | undefined;
	const initialCenter = $derived<[number, number]>(
		center ? [center.longitude, center.latitude] : [0, 0]
	);

	function select(longitude: number, latitude: number) {
		onSelect({
			longitude: Number(longitude.toFixed(6)),
			latitude: Number(Math.max(-MAX_MAP_LATITUDE, Math.min(MAX_MAP_LATITUDE, latitude)).toFixed(6))
		});
	}

	function onMapReady(instance: MapInstance) {
		map = instance;
		marker = new Marker({
			color: getComputedStyle(instance.getContainer()).getPropertyValue('--color-accent').trim()
		});
		instance.addControl(new NavigationControl({ showCompass: false }), 'top-right');
		instance.on('load', loaded);
		instance.on('error', failed);
		instance.on('click', clicked);
		return () => {
			instance.off('load', loaded);
			instance.off('error', failed);
			instance.off('click', clicked);
			marker?.remove();
			map = null;
		};
	}

	function loaded() {
		mapReady = true;
		mapError = false;
	}

	function failed() {
		if (!mapReady) mapError = true;
	}

	function clicked(event: MapMouseEvent) {
		if (!mapReady) return;
		const { lng, lat } = event.lngLat.wrap();
		select(lng, lat);
	}

	function selectMapCenter() {
		if (!map) return;
		const { lng, lat } = map.getCenter().wrap();
		select(lng, lat);
	}

	$effect(() => {
		if (!map || !marker) return;
		if (center) marker.setLngLat([center.longitude, center.latitude]).addTo(map);
		else marker.remove();
	});
</script>

<div class="overflow-hidden rounded-lg border border-ui-border-default">
	<Map {style} center={initialCenter} zoom={center ? PROJECT_MAP_ZOOM : 2}
		mapOptions={{ dragRotate: false, pitchWithRotate: false, scrollZoom: true }}
		{onMapReady} />
</div>
<div class="flex flex-wrap items-center gap-x-4 gap-y-2">
	<button type="button" onclick={selectMapCenter} disabled={!mapReady}
		class="min-h-[42px] rounded-lg border border-ui-border-default px-3 text-sm font-semibold text-ui-text-link hover:bg-ui-interactive-hover disabled:text-ui-disabled-text">
		Use map center
	</button>
	{#if mapError}
		<p role="status" class="text-sm text-ui-error">The map could not load. Enter coordinates below.</p>
	{:else if !mapReady}
		<p role="status" class="text-sm text-ui-text-secondary">Loading map…</p>
	{/if}
</div>
