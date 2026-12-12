<script lang="ts">
	import type { Snippet } from 'svelte';
	import { AttributionControl, NavigationControl, Popup, type GeoJSONSource, type Map as MapLibreMap, type MapMouseEvent } from 'maplibre-gl';
	import type { Feature, FeatureCollection, Point, Polygon } from 'geojson';
	import Map from '#lib/maps/Map.svelte';
	import { mockProject, type Camera, type Coordinates, type MapElement } from './mock-project';

	let { style, elements, selectedId, directionPreview, showCoverage, placing, onSelect, onPlace, children }: {
		style: string;
		elements: MapElement[];
		selectedId: string | null;
		directionPreview: number | null;
		showCoverage: boolean;
		placing: boolean;
		onSelect: (id: string | null) => void;
		onPlace: (position: Coordinates) => void;
		children: Snippet;
	} = $props();

	const sourceId = 'lab-elements';
	const cameraLayer = 'lab-cameras';
	const zoneLayer = 'lab-zones';
	const empty: FeatureCollection = { type: 'FeatureCollection', features: [] };
	let stage: HTMLDivElement;
	let map = $state.raw<MapLibreMap>();

	function coverageBoundary(camera: Camera, direction: number): Coordinates[] {
		const [longitude, latitude] = camera.position;
		const radiusInDegrees = 65 / 111_320;
		const longitudeRadius = radiusInDegrees / Math.cos(latitude * Math.PI / 180);
		const boundary = [camera.position];

		for (let offset = -35; offset <= 35; offset += 5) {
			const angle = (direction + offset) * Math.PI / 180;
			boundary.push([
				longitude + longitudeRadius * Math.sin(angle),
				latitude + radiusInDegrees * Math.cos(angle)
			]);
		}

		boundary.push(camera.position);
		return boundary;
	}

	$effect(() => {
		const source = map?.getSource<GeoJSONSource>(sourceId);
		if (!source) return;

		const features: Feature<Point | Polygon>[] = elements.map((element) => ({
			type: 'Feature',
			id: element.id,
			properties: { id: element.id, type: element.type, selected: element.id === selectedId },
			geometry: element.type === 'camera'
				? { type: 'Point', coordinates: element.position }
				: { type: 'Polygon', coordinates: [element.boundary] }
		}));
		const camera = showCoverage && elements.find((element) => element.id === selectedId);
		if (camera && camera.type === 'camera') {
			features.push({
				type: 'Feature',
				properties: { type: 'coverage' },
				geometry: { type: 'Polygon', coordinates: [coverageBoundary(camera, directionPreview ?? camera.direction)] }
			});
		}
		source.setData({ type: 'FeatureCollection', features });
	});

	function connectMap(instance: MapLibreMap) {
		instance.addControl(new NavigationControl({ showCompass: false }), 'top-right');
		instance.addControl(new AttributionControl({ compact: true }), 'top-right');

		const onLoad = () => {
			const colors = getComputedStyle(stage);
			const primary = colors.getPropertyValue('--color-primary').trim();
			const accent = colors.getPropertyValue('--color-accent').trim();
			const onPrimary = colors.getPropertyValue('--color-on-primary').trim();

			instance.addSource(sourceId, { type: 'geojson', data: empty });
			instance.addLayer({
				id: zoneLayer, type: 'fill', source: sourceId, filter: ['==', ['get', 'type'], 'zone'],
				paint: {
					'fill-color': ['case', ['boolean', ['get', 'selected'], false], accent, primary],
					'fill-opacity': ['case', ['boolean', ['get', 'selected'], false], 0.42, 0.22]
				}
			});
			instance.addLayer({
				id: 'lab-zone-outlines', type: 'line', source: sourceId, filter: ['==', ['get', 'type'], 'zone'],
				paint: { 'line-color': ['case', ['boolean', ['get', 'selected'], false], accent, primary], 'line-width': 2, 'line-dasharray': [3, 2] }
			});
			instance.addLayer({
				id: 'lab-camera-coverage', type: 'fill', source: sourceId, filter: ['==', ['get', 'type'], 'coverage'],
				paint: { 'fill-color': accent, 'fill-opacity': 0.32, 'fill-outline-color': accent }
			});
			instance.addLayer({
				id: cameraLayer, type: 'circle', source: sourceId, filter: ['==', ['get', 'type'], 'camera'],
				paint: {
					'circle-color': ['case', ['boolean', ['get', 'selected'], false], accent, primary],
					'circle-radius': ['case', ['boolean', ['get', 'selected'], false], 9, 7],
					'circle-stroke-color': onPrimary,
					'circle-stroke-width': 2
				}
			});
			map = instance;
		};

		const canvas = instance.getCanvas();
		const tooltip = new Popup({ closeButton: false, closeOnClick: false, offset: 12, className: 'lab-element-tooltip' });
		const elementAt = (event: MapMouseEvent) => {
			if (!instance.getLayer(cameraLayer)) return;
			const [element] = instance.queryRenderedFeatures(event.point, { layers: [cameraLayer, zoneLayer] });
			return elements.find((candidate) => candidate.id === element?.properties.id);
		};
		const clearTooltip = () => {
			canvas.style.cursor = '';
			tooltip.remove();
		};
		const onMove = (event: MapMouseEvent) => {
			const element = !placing && elementAt(event);
			if (!element) {
				clearTooltip();
				return;
			}
			canvas.style.cursor = 'pointer';
			tooltip.setText(element.name).setLngLat(event.lngLat);
			if (!tooltip.isOpen()) tooltip.addTo(instance);
		};
		const onClick = (event: MapMouseEvent) => {
			clearTooltip();
			if (placing) {
				const { lng, lat } = event.lngLat.wrap();
				onPlace([lng, lat]);
				return;
			}

			onSelect(elementAt(event)?.id ?? null);
		};

		instance.once('load', onLoad);
		instance.on('click', onClick);
		instance.on('mousemove', onMove);
		canvas.addEventListener('mouseleave', clearTooltip);

		return () => {
			instance.off('load', onLoad);
			instance.off('click', onClick);
			instance.off('mousemove', onMove);
			canvas.removeEventListener('mouseleave', clearTooltip);
			clearTooltip();
		};
	}
</script>

<div bind:this={stage} class="relative isolate min-h-[360px] flex-1 overflow-hidden bg-ui-bg-subtle" class:placing>
	<div class="absolute inset-0">
		<Map {style} center={mockProject.center} zoom={mockProject.zoom} mapOptions={{ attributionControl: false }} onMapReady={connectMap} />
	</div>
	{@render children()}
</div>

<style>
	.placing :global(.maplibregl-canvas-container) {
		cursor: crosshair;
	}

	:global(.lab-element-tooltip) {
		pointer-events: none;
	}

	:global(.lab-element-tooltip .maplibregl-popup-content) {
		background: var(--color-bg-elevated);
		color: var(--color-text-primary);
		font-weight: 600;
		overflow-wrap: anywhere;
	}
</style>
