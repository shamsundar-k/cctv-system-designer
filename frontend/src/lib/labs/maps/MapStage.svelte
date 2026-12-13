<script lang="ts">
	import type { Snippet } from 'svelte';
	import { AttributionControl, LngLatBounds, Marker, NavigationControl, Popup, type GeoJSONSource, type Map as MapLibreMap, type MapMouseEvent } from 'maplibre-gl';
	import type { Feature, FeatureCollection, LineString, Point, Polygon } from 'geojson';
	import Map from '#lib/maps/Map.svelte';
	import { formatDistance, measurePath, measureSegment, type Measurement } from './measurements';
	import { mockProject, type Camera, type Coordinates, type MapElement } from './mock-project';

	let { style, elements, selectedId, directionPreview, showCoverage, placing, drawing, measuring, measurePoints, cursor, measurements,
		onReady, onSelect, onPlace, onMeasurePoint, onMeasureMove, children }: {
		style: string;
		elements: MapElement[];
		selectedId: string | null;
		directionPreview: number | null;
		showCoverage: boolean;
		placing: boolean;
		drawing: boolean;
		measuring: boolean;
		measurePoints: Coordinates[];
		cursor: Coordinates | null;
		measurements: Measurement[];
		onReady: () => void;
		onSelect: (id: string | null) => void;
		onPlace: (position: Coordinates) => void;
		onMeasurePoint: (position: Coordinates) => void;
		onMeasureMove: (position: Coordinates | null) => void;
		children: Snippet;
	} = $props();

	const sourceId = 'lab-elements';
	const cameraLayer = 'lab-cameras';
	const zoneLayer = 'lab-zones';
	const lineLayer = 'lab-lines';
	const measurementLayer = 'lab-measurement-lines';
	const measurementSource = 'lab-measurements';
	const previewSource = 'lab-measurement-preview';
	const empty: FeatureCollection = { type: 'FeatureCollection', features: [] };
	let stage: HTMLDivElement;
	let map = $state.raw<MapLibreMap>();
	let previewLabel = $state.raw<Marker>();

	export function zoomTo(points: Coordinates[]) {
		if (!map || !points.length) return;
		if (points.length === 1) {
			map.easeTo({ center: points[0], zoom: Math.max(map.getZoom(), 17) });
			return;
		}
		const bounds = new LngLatBounds(points[0], points[0]);
		for (const point of points.slice(1)) bounds.extend(point);
		map.fitBounds(bounds, { padding: 96, maxZoom: 18 });
	}

	function line(points: Coordinates[]): Feature<LineString> {
		return { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: points } };
	}

	function midpoint(start: Coordinates, end: Coordinates): Coordinates {
		return [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2];
	}

	function measurementLabel(active = false) {
		const element = document.createElement('span');
		element.className = active ? 'lab-distance-label lab-distance-preview' : 'lab-distance-label';
		element.setAttribute('aria-hidden', 'true');
		return new Marker({ element, offset: [0, -13] });
	}

	$effect(() => {
		const instance = map;
		const source = instance?.getSource<GeoJSONSource>(measurementSource);
		if (!instance || !source) return;

		const features: Feature<Point | LineString>[] = [];
		const labels: Marker[] = [];
		for (const { points, id } of [...measurements.map((measurement) => ({ points: measurement.points, id: `measurement-${measurement.id}` })), { points: measurePoints, id: null }]) {
			for (const point of points) {
				features.push({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: point } });
			}
			if (points.length < 2) continue;
			features.push({ ...line(points), properties: { id, selected: id !== null && id === selectedId } });
			if (!id && !measuring) continue;
			measurePath(points).forEach((distance, index) => {
				const label = measurementLabel();
				label.getElement().textContent = formatDistance(distance);
				labels.push(label.setLngLat(midpoint(points[index], points[index + 1])).addTo(instance));
			});
		}
		source.setData({ type: 'FeatureCollection', features });
		return () => { for (const label of labels) label.remove(); };
	});

	$effect(() => {
		const instance = map;
		const source = instance?.getSource<GeoJSONSource>(previewSource);
		const label = previewLabel;
		if (!instance || !source || !label) return;

		const start = measurePoints.at(-1);
		if (!start || !cursor) {
			source.setData(empty);
			label.remove();
			return;
		}

		source.setData(line([start, cursor]));
		if (!measuring) {
			label.remove();
			return;
		}
		const element = label.getElement();
		element.textContent = formatDistance(measureSegment(start, cursor));
		label.setLngLat(midpoint(start, cursor));
		if (!element.isConnected) label.addTo(instance);
	});

	$effect(() => {
		const zoom = map?.doubleClickZoom;
		if (!drawing || !zoom?.isEnabled()) return;
		zoom.disable();
		return () => zoom.enable();
	});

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

		const features: Feature<Point | Polygon | LineString>[] = elements.map((element) => ({
			type: 'Feature',
			id: element.id,
			properties: { id: element.id, type: element.type, selected: element.id === selectedId },
			geometry: element.type === 'camera'
				? { type: 'Point', coordinates: element.position }
				: element.type === 'line' ? { type: 'LineString', coordinates: element.points } : { type: 'Polygon', coordinates: [element.boundary] }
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
				id: lineLayer, type: 'line', source: sourceId, filter: ['==', ['get', 'type'], 'line'],
				paint: { 'line-color': ['case', ['boolean', ['get', 'selected'], false], accent, primary], 'line-width': 3 }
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
			instance.addSource(measurementSource, { type: 'geojson', data: empty });
			instance.addSource(previewSource, { type: 'geojson', data: empty });
			instance.addLayer({
				id: measurementLayer, type: 'line', source: measurementSource,
				paint: { 'line-color': accent, 'line-width': ['case', ['boolean', ['get', 'selected'], false], 5, 3] }
			});
			instance.addLayer({
				id: 'lab-measurement-preview-line', type: 'line', source: previewSource,
				paint: { 'line-color': accent, 'line-width': 3, 'line-dasharray': [2, 2] }
			});
			instance.addLayer({
				id: 'lab-measurement-vertices', type: 'circle', source: measurementSource,
				paint: { 'circle-color': accent, 'circle-radius': 4, 'circle-stroke-color': onPrimary, 'circle-stroke-width': 1.5 }
			});
			previewLabel = measurementLabel(true);
			map = instance;
			onReady();
		};

		const canvas = instance.getCanvas();
		const tooltip = new Popup({ closeButton: false, closeOnClick: false, offset: 12, className: 'lab-element-tooltip' });
		const elementAt = (event: MapMouseEvent) => {
			if (!instance.getLayer(cameraLayer)) return;
			const [element] = instance.queryRenderedFeatures(event.point, { layers: [cameraLayer, zoneLayer, lineLayer, measurementLayer] });
			const id: unknown = element?.properties.id;
			if (typeof id !== 'string') return;
			const placed = elements.find((candidate) => candidate.id === id);
			const measurement = measurements.find((candidate) => `measurement-${candidate.id}` === id);
			if (placed) return placed;
			if (measurement) return { id, name: measurement.name ?? `Measurement ${measurement.id}` };
		};
		const clearTooltip = () => {
			canvas.style.cursor = '';
			tooltip.remove();
		};
		const onMove = (event: MapMouseEvent) => {
			if (drawing) {
				clearTooltip();
				if (measurePoints.length) onMeasureMove([event.lngLat.lng, event.lngLat.lat]);
				return;
			}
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
			if (drawing) {
				onMeasurePoint([event.lngLat.lng, event.lngLat.lat]);
				return;
			}
			if (placing) {
				const { lng, lat } = event.lngLat.wrap();
				onPlace([lng, lat]);
				return;
			}

			onSelect(elementAt(event)?.id ?? null);
		};
		const onPointerLeave = () => {
			clearTooltip();
			if (drawing) onMeasureMove(null);
		};

		instance.once('load', onLoad);
		instance.on('click', onClick);
		instance.on('mousemove', onMove);
		canvas.addEventListener('mouseleave', onPointerLeave);

		return () => {
			instance.off('load', onLoad);
			instance.off('click', onClick);
			instance.off('mousemove', onMove);
			canvas.removeEventListener('mouseleave', onPointerLeave);
			previewLabel?.remove();
			clearTooltip();
		};
	}
</script>

<div bind:this={stage} class="relative isolate min-h-[360px] flex-1 overflow-hidden bg-ui-bg-subtle" class:drawing={placing || drawing}>
	<div class="absolute inset-0">
		<Map {style} center={mockProject.center} zoom={mockProject.zoom} mapOptions={{ attributionControl: false }} onMapReady={connectMap} />
	</div>
	{@render children()}
</div>

<style>
	.drawing :global(.maplibregl-canvas-container) {
		cursor: crosshair;
	}

	:global(.lab-distance-label) {
		pointer-events: none;
		border: 1px solid var(--color-border-default);
		border-radius: 4px;
		background: var(--color-bg-elevated);
		color: var(--color-text-primary);
		padding: 1px 5px;
		font-size: 0.75rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	:global(.lab-distance-preview) {
		z-index: 1;
		border-color: var(--color-accent);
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
