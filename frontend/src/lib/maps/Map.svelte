<script lang="ts">
	import { onMount } from 'svelte';
	import {
		Map as MapLibreMap,
		setWorkerUrl,
		type MapOptions,
		type Map as MapLibreMapInstance,
		type StyleSpecification
	} from 'maplibre-gl';
	import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
	import 'maplibre-gl/dist/maplibre-gl.css';

	type Coordinates = [number, number];

	type Props = {
		style: string | StyleSpecification;
		center?: Coordinates;
		zoom?: number;
		bearing?: number;
		pitch?: number;
		class?: string;
		mapOptions?: Partial<MapOptions>;
		onMapReady?: (map: MapLibreMapInstance) => void | (() => void);
		onInitializationError?: () => void;
	};

	let {
		style,
		center = [0, 0],
		zoom = 2,
		bearing = 0,
		pitch = 0,
		class: className = '',
		mapOptions = {},
		onMapReady,
		onInitializationError
	}: Props = $props();

	let containerElement: HTMLDivElement;

	onMount(() => {
		setWorkerUrl(workerUrl);

		let map: MapLibreMapInstance;
		try {
			map = new MapLibreMap({
				...mapOptions,
				container: containerElement,
				style,
				center,
				zoom,
				bearing,
				pitch
			});
		} catch (error) {
			if (!onInitializationError) throw error;
			onInitializationError();
			return;
		}

		const cleanup = onMapReady?.(map);

		return () => {
			cleanup?.();
			map.remove();
		};
	});
</script>

<div
	bind:this={containerElement}
	class="h-full min-h-[320px] w-full {className}"
	aria-label="Interactive map"
></div>
