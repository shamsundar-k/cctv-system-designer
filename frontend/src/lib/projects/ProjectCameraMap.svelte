<script lang="ts">
	import type { Snippet } from 'svelte';
	import { drawingFeatures, type Shape } from './shapes.ts';
	import { Marker, Popup, type ExpressionSpecification, type GeoJSONSource, type Map as MapLibreMap, type MapMouseEvent } from 'maplibre-gl';
	import MapWorkspaceStage from '#lib/maps/MapWorkspaceStage.svelte';
	import { doriLevels } from '#lib/camera-fov/dori.ts';
	import { cameraCoverageFeatures, cameraDoriFeatures, cameraMapFeatures } from './camera-map.ts';
	import type { CameraCoverage } from './camera-coverage.ts';
	import type { CameraDoriCoverage } from './camera-dori.ts';
	import type { Coordinates, ProjectCamera } from './project-design.ts';

	let { shapes, draft, style, center, zoom, cameras, selectedId, placing, coverages, doriCoverages, showFov, showDori, hiddenCoverageIds,
		onReady, onError, onPlace, onSelect, children }: {
		shapes: Shape[];
		draft: Coordinates[];
		style: string | import('maplibre-gl').StyleSpecification | undefined;
		center: Coordinates;
		zoom: number;
		cameras: ProjectCamera[];
		selectedId: string | null;
		placing: boolean;
		coverages: ReadonlyMap<string, CameraCoverage>;
		doriCoverages: ReadonlyMap<string, CameraDoriCoverage>;
		showFov: boolean;
		showDori: boolean;
		hiddenCoverageIds: ReadonlySet<string>;
		onReady: () => void;
		onError: () => void;
		onPlace: (position: Coordinates) => void;
		onSelect: (id: string | null) => void;
		children: Snippet;
	} = $props();

	const sourceId = 'project-cameras';
	const layerId = 'project-camera-markers';
	const coverageSourceId = 'project-camera-coverage';
	const coverageLayerId = 'project-camera-coverage-fill';
	const doriSourceId = 'project-camera-dori';
	let map = $state.raw<MapLibreMap>();
	let popup = $state.raw<Popup>();

	export function zoomTo(position: Coordinates) {
		if (!map) return;
		map.easeTo({ center: position, zoom: Math.max(map.getZoom(), 17) });
	}

	$effect(() => {
		map?.getSource<GeoJSONSource>(sourceId)?.setData(cameraMapFeatures(cameras, selectedId));
		popup?.remove();
	});
	$effect(() => {
		map?.getSource<GeoJSONSource>(coverageSourceId)?.setData(cameraCoverageFeatures(coverages, selectedId, showFov, hiddenCoverageIds));
	});
	$effect(() => {
		map?.getSource<GeoJSONSource>(doriSourceId)?.setData(cameraDoriFeatures(doriCoverages, selectedId, showDori, hiddenCoverageIds));
	});

	$effect(() => {
		if (!map) return;
		map.getCanvas().style.cursor = placing ? 'crosshair' : '';
		popup?.remove();
	});

	$effect(() => {
		if (!map) return;
		map.getSource<GeoJSONSource>('drawings')?.setData(drawingFeatures(shapes,selectedId,draft));
		const pins: Marker[] = [];
		for (const item of [...shapes,...cameras]) {
			if (item.type !== 'marker' && item.type !== 'camera') continue;
			const icon = item.style?.icon ?? (item.type==='camera' ? 'dot' : 'pin');
			if (item.type==='camera' && icon==='dot' && !item.style?.color) continue;
			const color = item.style?.color ?? '#0284c7';
			const element = icon==='pin' ? undefined : document.createElement('div');
			if (element) element.style.cssText = 'width:18px;height:18px;border:2px solid white;background:'+color+';border-radius:'+(icon==='dot'?'50%':'2px');
			const pin = new Marker({element,color}).setLngLat(item.type==='camera' ? item.position : item.points[0]).addTo(map);
			const el = pin.getElement();
			el.title = item.name;
			el.style.pointerEvents = placing ? 'none' : 'auto';
			el.style.cursor = 'pointer';
			el.style.filter = selectedId===item.id ? 'drop-shadow(0 0 5px orange)' : '';
			el.onclick = event => { event.stopPropagation(); onSelect(item.id); };
			pins.push(pin);
		}
		return () => pins.forEach(pin => pin.remove());
	});

	function connectMap(instance: MapLibreMap) {
		const canvas = instance.getCanvas();
		const tooltip = new Popup({ closeButton: false, closeOnClick: false, offset: 12, className: 'project-camera-tooltip' });
		popup = tooltip;

		function loaded() {
			try {
				const colors = getComputedStyle(instance.getContainer());
				const primary = colors.getPropertyValue('--color-primary').trim();
				const accent = colors.getPropertyValue('--color-accent').trim();
				const onPrimary = colors.getPropertyValue('--color-on-primary').trim();
				instance.addSource(coverageSourceId, { type: 'geojson', data: cameraCoverageFeatures(coverages, selectedId, showFov, hiddenCoverageIds) });
				instance.addLayer({ id: coverageLayerId, type: 'fill', source: coverageSourceId, paint: {
					'fill-color': ['case', ['boolean', ['get', 'selected'], false], accent, primary],
					'fill-opacity': ['case', ['boolean', ['get', 'selected'], false], 0.32, 0.2]
				} });
				const zoneColor = (index: number) => colors.getPropertyValue(`--color-${doriLevels[index].color}`).trim();
				const doriColor: ExpressionSpecification = ['match', ['get', 'level'],
					doriLevels[0].name, zoneColor(0), doriLevels[1].name, zoneColor(1),
					doriLevels[2].name, zoneColor(2), doriLevels[3].name, zoneColor(3), primary];
				instance.addSource(doriSourceId, { type: 'geojson', data: cameraDoriFeatures(doriCoverages, selectedId, showDori, hiddenCoverageIds) });
				instance.addLayer({ id: 'project-camera-dori-fill', type: 'fill', source: doriSourceId, paint: {
					'fill-color': doriColor,
					'fill-opacity': ['case', ['boolean', ['get', 'selected'], false], 0.58, 0.4]
				} });
				instance.addLayer({ id: 'project-camera-dori-outline', type: 'line', source: doriSourceId, paint: {
					'line-color': doriColor,
					'line-width': ['case', ['boolean', ['get', 'selected'], false], 1.6, 1]
				} });
				instance.addLayer({ id: 'project-camera-coverage-outline', type: 'line', source: coverageSourceId, paint: {
					'line-color': ['case', ['boolean', ['get', 'selected'], false], accent, primary],
					'line-width': ['case', ['boolean', ['get', 'selected'], false], 2, 1.2]
				} });
				instance.addSource('drawings',{type:'geojson',data:drawingFeatures(shapes,selectedId,draft)});
				instance.addLayer({id:'areas',source:'drawings',type:'fill',filter:['==',['geometry-type'],'Polygon'],
					paint:{'fill-color':['get','color'],'fill-opacity':0.22}});
				instance.addLayer({id:'outlines',source:'drawings',type:'line',filter:['!=',['geometry-type'],'Point'],
					paint:{'line-color':['get','color'],'line-width':['case',['boolean',['get','selected'],false],6,3]}});
				instance.addLayer({id:'vertices',source:'drawings',type:'circle',filter:['all',['==',['geometry-type'],'Point'],['!',['has','id']]],
					paint:{'circle-color':'#d97706','circle-radius':5,'circle-stroke-color':'white','circle-stroke-width':1}});
				instance.addSource(sourceId, { type: 'geojson', data: cameraMapFeatures(cameras, selectedId) });
				instance.addLayer({ id: layerId, type: 'circle', source: sourceId, paint: {
					'circle-color': ['case', ['boolean', ['get', 'selected'], false], accent, primary],
					'circle-radius': ['case', ['boolean', ['get', 'selected'], false], 9, 7],
					'circle-stroke-color': onPrimary,
					'circle-stroke-width': 2
				} });
				map = instance;
				onReady();
			} catch {
				onError();
			}
		}

		function cameraAt(point: MapMouseEvent['point']) {
			if (!instance.getLayer(layerId)) return undefined;
			const [feature] = instance.queryRenderedFeatures(point, { layers: [layerId] });
			return cameras.find(camera => camera.id === feature?.properties?.id);
		}

		function clearHover() {
			canvas.style.cursor = placing ? 'crosshair' : '';
			tooltip.remove();
		}

		function handleMove(event: MapMouseEvent) {
			const camera = placing ? undefined : cameraAt(event.point);
			if (!camera) { clearHover(); return; }
			canvas.style.cursor = 'pointer';
			tooltip.setText(camera.name).setLngLat(event.lngLat);
			if (!tooltip.isOpen()) tooltip.addTo(instance);
		}

		function handleClick(event: MapMouseEvent) {
			if (!instance.getLayer(layerId)) return;
			clearHover();
			if (placing) {
				const { lng, lat } = event.lngLat.wrap();
				onPlace([lng, lat]);
			} else {
				const hit = instance.queryRenderedFeatures(event.point,{layers:['outlines','areas']})[0];
				onSelect(cameraAt(event.point)?.id ?? hit?.properties?.id ?? null);
			}
		}

		instance.on('error', onError);
		if (instance.loaded()) loaded();
		else instance.once('load', loaded);
		instance.on('click', handleClick);
		instance.on('mousemove', handleMove);
		canvas.addEventListener('mouseleave', clearHover);
		return () => {
			instance.off('load', loaded);
			instance.off('error', onError);
			instance.off('click', handleClick);
			instance.off('mousemove', handleMove);
			canvas.removeEventListener('mouseleave', clearHover);
			tooltip.remove();
			canvas.style.cursor = '';
			map = undefined;
			popup = undefined;
		};
	}
</script>

<MapWorkspaceStage {style} {center} {zoom} onMapReady={connectMap} onInitializationError={onError}>
	{@render children()}
</MapWorkspaceStage>

<style>
	:global(.project-camera-tooltip) { pointer-events: none; }
	:global(.project-camera-tooltip .maplibregl-popup-content) {
		background: var(--color-bg-elevated);
		color: var(--color-text-primary);
		font-weight: 600;
		overflow-wrap: anywhere;
	}
</style>
