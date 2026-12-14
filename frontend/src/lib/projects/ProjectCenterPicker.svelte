<script lang="ts">
	import { Marker, NavigationControl, type Map as MapInstance, type MapMouseEvent } from 'maplibre-gl';
	import Map from '#lib/maps/Map.svelte';
	import { MAX_MAP_LATITUDE, PROJECT_MAP_ZOOM, type ProjectCenter } from './project';

	const SOUTH_INDIA_CENTER: [number, number] = [78, 13.7];
	const SOUTH_INDIA_ZOOM = 4.2;

	let { style, center, onSelect }: {
		style: string;
		center: ProjectCenter | null;
		onSelect: (center: ProjectCenter) => void;
	} = $props();

	let map = $state.raw<MapInstance | null>(null);
	let mapReady = $state(false);
	let mapError = $state(false);
	let marker: Marker | undefined;
	let appliedStyle: string;
	const initialCenter = $derived<[number, number]>(
		center ? [center.longitude, center.latitude] : SOUTH_INDIA_CENTER
	);

	function select(longitude: number, latitude: number) {
		onSelect({
			longitude: Number(longitude.toFixed(6)),
			latitude: Number(Math.max(-MAX_MAP_LATITUDE, Math.min(MAX_MAP_LATITUDE, latitude)).toFixed(6))
		});
	}

	function onMapReady(instance: MapInstance) {
		appliedStyle = style;
		map = instance;
		marker = new Marker({
			color: getComputedStyle(instance.getContainer()).getPropertyValue('--color-accent').trim()
		});
		instance.addControl(new NavigationControl({ showCompass: false }), 'top-right');
		instance.on('style.load', loaded);
		instance.on('error', failed);
		instance.on('click', clicked);
		return () => {
			instance.off('style.load', loaded);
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
		if (!map || style === appliedStyle) return;
		appliedStyle = style;
		mapReady = false;
		mapError = false;
		map.setStyle(style, { diff: false });
	});

	$effect(() => {
		if (!map || !marker) return;
		if (center) marker.setLngLat([center.longitude, center.latitude]).addTo(map);
		else marker.remove();
	});
</script>

<div class="overflow-hidden rounded-lg border border-ui-border-default">
	<Map {style} center={initialCenter} zoom={center ? PROJECT_MAP_ZOOM : SOUTH_INDIA_ZOOM}
		mapOptions={{ dragRotate: false, pitchWithRotate: false, scrollZoom: true }}
		{onMapReady} onInitializationError={failed} />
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
