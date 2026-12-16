<script lang="ts">
	import { goto } from '$app/navigation';
	import type { LineString, Polygon } from 'geojson';
	import ElementsPanel from './ElementsPanel.svelte';
	import FloatingPanel from './FloatingPanel.svelte';
	import MapStage from './MapStage.svelte';
	import MapToolbar, { type MapTool, type Panel } from './MapToolbar.svelte';
	import ProjectToolbar from './ProjectToolbar.svelte';
	import PropertiesPanel from './PropertiesPanel.svelte';
	import { formatDistance, measurePath, measureSegment, type Measurement, type MeasurementMode } from './measurements';
	import { folderOptions, measurementItem, type Folder, type InventoryItem, type InventoryView } from './inventory';
	import { mockProject, type Coordinates, type MapElement } from './mock-project';
	import { shapeTools, type ShapeTool } from './shape-drawing';

	let { style }: { style: string } = $props();

	type ProjectSnapshot = { elements: MapElement[]; measurements: Measurement[]; folders: Folder[] };
	const initialProject: ProjectSnapshot = {
		elements: mockProject.elements,
		measurements: [{ id: 1, name: 'Gate to courtyard', mode: 'distance', folderId: 'entrance', points: [[77.598, 12.9787], [77.59845, 12.97915]] }],
		folders: [{ id: 'entrance', name: 'Entrance area' }, { id: 'service', name: 'Service area' }, { id: 'shared', name: 'Shared infrastructure' }]
	};
	let currentProject = $state.raw(initialProject);
	let lastSaved = $state(JSON.stringify(initialProject));
	const currentElements = $derived(currentProject.elements);
	const dirty = $derived(JSON.stringify(currentProject) !== lastSaved);

	let selectedId = $state<string | null>(null);
	let directionPreview = $state<number | null>(null);
	let showCoverage = $state(true);
	let placing = $state(false);
	let exitDialog: HTMLDialogElement;
	let nextCamera = mockProject.elements.filter((element) => element.type === 'camera').length + 1;
	let shapeMode = $state<ShapeTool | null>(null);
	let drawOpen = $state(false);
	let drawingTools = $state<HTMLDivElement>();
	let drawnShape = $state('');
	let view = $state<InventoryView>('types');
	let destination = $state<string>();
	let stage: ReturnType<typeof MapStage>;
	let nextGeometry = 1;
	let nextFolder = 1;
	let mapReady = $state(false);
	let measureOpen = $state(false);
	let measureMode = $state<MeasurementMode | null>(null);
	let measurePoints = $state.raw<Coordinates[]>([]);
	let cursor = $state.raw<Coordinates | null>(null);
	let temporaryMeasurements = $state.raw<Measurement[]>([]);
	let measurementsVisible = $state(true);
	let nextMeasurement = 2;
	const items = $derived([...currentElements, ...currentProject.measurements.map((item) => measurementItem(item, false)), ...temporaryMeasurements.map((item) => measurementItem(item, true))]);
	const selected = $derived(items.find((element) => element.id === selectedId));
	const activeTool = $derived<MapTool>(placing ? 'camera' : shapeMode ? 'draw' : measureMode ? 'measure' : 'select');
	const editableZone = $derived(activeTool === 'select' && !drawOpen && !measureOpen && selected?.type === 'zone' ? selected : null);
	const destinationName = $derived(folderOptions(currentProject.folders).find((folder) => folder.id === destination)?.path);
	const canFinishMeasurement = $derived(measurePoints.length >= 2);
	const segments = $derived(measurePath(measurePoints));
	const lastPoint = $derived(measurePoints.at(-1));
	const preview = $derived(cursor && lastPoint ? measureSegment(lastPoint, cursor) : null);
	const visibleMeasurements = $derived(measurementsVisible ? [...temporaryMeasurements, ...currentProject.measurements] : []);

	let viewportWidth = $state(640);
	let elementsOpen = $state(true);
	let propertiesOpen = $state(false);
	let activePanel = $state<Panel>('elements');
	const narrow = $derived(viewportWidth < 640);
	const showElements = $derived(elementsOpen && (!narrow || !propertiesOpen || activePanel === 'elements'));
	const showProperties = $derived(propertiesOpen && (!narrow || !elementsOpen || activePanel === 'properties'));

	$effect(() => {
		if (drawOpen) drawingTools?.querySelector('button')?.focus();
	});

	function togglePanel(panel: Panel) {
		if (panel === 'elements') {
			if (showElements) closeElements();
			else openElements();
		} else {
			const open = showProperties;
			directionPreview = null;
			propertiesOpen = !open;
			if (narrow && propertiesOpen) elementsOpen = false;
			activePanel = 'properties';
		}
	}

	function openElements() {
		elementsOpen = true;
		activePanel = 'elements';
		if (narrow) propertiesOpen = false;
	}

	function closeElements() {
		elementsOpen = false;
	}

	function toggleMeasurements() {
		const open = !measureOpen;
		resetTool();
		measureOpen = open;
	}

	function selectElement(id: string | null) {
		selectedId = id;
		directionPreview = null;
	}

	function openProperties(id: string) {
		selectElement(id);
		propertiesOpen = true;
		if (narrow) elementsOpen = false;
		activePanel = 'properties';
	}

	function chooseTool(tool: MapTool) {
		if (tool === 'measure') return toggleMeasurements();
		const open = tool === 'draw' && !drawOpen;
		resetTool();
		placing = tool === 'camera';
		drawOpen = open;
	}

	function chooseShape(tool: ShapeTool) {
		drawOpen = false;
		drawnShape = '';
		shapeMode = tool;
	}

	function placeCamera(position: Coordinates) {
		const number = nextCamera++;
		const id = `camera-${number}`;
		currentProject = {
			...currentProject,
			elements: [...currentElements, { id, type: 'camera', name: `Camera ${number}`, position, direction: 0, folderId: destination }]
		};
		placing = false;
		openProperties(id);
	}

	function updateName(name: string) {
		if (!selected || selected.type === 'measurement' || selected.name === name) return;
		currentProject = {
			...currentProject,
			elements: currentElements.map((element) => element.id === selectedId ? { ...element, name } : element)
		};
	}

	function updateDirection(direction: number) {
		directionPreview = null;
		if (selected?.type !== 'camera' || selected.direction === direction) return;
		currentProject = {
			...currentProject,
			elements: currentElements.map((element) => element.id === selectedId && element.type === 'camera' ? { ...element, direction } : element)
		};
	}

	function resetTool() {
		placing = false;
		shapeMode = null;
		drawOpen = false;
		measureOpen = false;
		measureMode = null;
		measurePoints = [];
		cursor = null;
	}

	function cancelTool() {
		if (drawOpen || shapeMode) document.getElementById('map-draw-tool')?.focus();
		resetTool();
	}

	function finishShape(geometry: LineString | Polygon) {
		if (!shapeMode) return;
		const number = nextGeometry++;
		const name = `${shapeTools[shapeMode].label} ${number}`;
		const base = { id: `shape-${number}`, folderId: destination, name };
		const element: MapElement = geometry.type === 'LineString'
			? { ...base, type: 'line', points: geometry.coordinates.map(([lng, lat]) => [lng, lat]) }
			: { ...base, type: 'zone', boundary: geometry.coordinates[0].map(([lng, lat]) => [lng, lat]) };
		currentProject = { ...currentProject, elements: [...currentElements, element] };
		selectElement(element.id);
		drawnShape = `${name} added to project elements.`;
		resetTool();
	}

	function editPolygon(id: string, geometry: Polygon) {
		if (editableZone?.id !== id) return;
		const boundary = geometry.coordinates[0].map(([lng, lat]): Coordinates => [lng, lat]);
		if (JSON.stringify(boundary) === JSON.stringify(editableZone.boundary)) return;

		currentProject = {
			...currentProject,
			elements: currentElements.map((element) => element.type === 'zone' && element.id === id ? { ...element, boundary } : element)
		};
	}

	function finishMeasurement() {
		if (!measureMode || !canFinishMeasurement) return;
		const id = nextMeasurement++;
		temporaryMeasurements = [...temporaryMeasurements, { id, mode: measureMode, points: measurePoints, folderId: destination }];
		measurementsVisible = true;
		selectElement(`measurement-${id}`);
		resetTool();
	}

	function addMeasurePoint(point: Coordinates) {
		if (lastPoint?.[0] === point[0] && lastPoint[1] === point[1]) return;
		measurePoints = [...measurePoints, point];
		cursor = null;
		if (measureMode === 'distance' && measurePoints.length === 2) finishMeasurement();
	}

	function keepMeasurement(measurement: Measurement) {
		temporaryMeasurements = temporaryMeasurements.filter(({ id }) => id !== measurement.id);
		currentProject = { ...currentProject, measurements: [...currentProject.measurements, measurement] };
	}

	function removeMeasurement(id: number) {
		if (temporaryMeasurements.some((measurement) => measurement.id === id)) {
			temporaryMeasurements = temporaryMeasurements.filter((measurement) => measurement.id !== id);
			return;
		}
		currentProject = { ...currentProject, measurements: currentProject.measurements.filter((measurement) => measurement.id !== id) };
	}

	function createFolder(name: string, parentId?: string) {
		currentProject = { ...currentProject, folders: [...currentProject.folders, { id: `folder-${nextFolder++}`, name, parentId }] };
	}

	function removeFolder(folder: Folder) {
		const moveUp = <T extends { folderId?: string },>(item: T) => item.folderId === folder.id ? { ...item, folderId: folder.parentId } : item;
		currentProject = {
			folders: currentProject.folders.filter(({ id }) => id !== folder.id).map((child) => child.parentId === folder.id ? { ...child, parentId: folder.parentId } : child),
			elements: currentElements.map(moveUp), measurements: currentProject.measurements.map(moveUp)
		};
		temporaryMeasurements = temporaryMeasurements.map(moveUp);
		if (destination === folder.id) destination = folder.parentId;
	}

	function moveItem(item: InventoryItem, folderId?: string) {
		if (item.folderId === folderId) return;
		if (item.type !== 'measurement') {
			currentProject = { ...currentProject, elements: currentElements.map((element) => element.id === item.id ? { ...element, folderId } : element) };
		} else {
			const move = (measurement: Measurement) => measurement.id === item.measurementId ? { ...measurement, folderId } : measurement;
			if (item.temporary) temporaryMeasurements = temporaryMeasurements.map(move);
			else currentProject = { ...currentProject, measurements: currentProject.measurements.map(move) };
		}
	}

	function deleteItem(item: InventoryItem) {
		if (item.type === 'measurement') removeMeasurement(item.measurementId);
		else currentProject = { ...currentProject, elements: currentElements.filter(({ id }) => id !== item.id) };
		if (selectedId === item.id) selectElement(null);
	}

	function zoomTo(item: InventoryItem) {
		selectElement(item.id);
		stage.zoomTo(item.type === 'camera' ? [item.position] : item.type === 'zone' ? item.boundary : item.points);
	}

	function handleKey(event: KeyboardEvent) {
		if (event.defaultPrevented || document.querySelector('dialog[open]')) return;
		if (event.key === 'Escape' && (activeTool !== 'select' || drawOpen || measureOpen)) {
			event.preventDefault();
			cancelTool();
		} else if (event.key === 'Escape' && editableZone) {
			event.preventDefault();
			selectElement(null);
		}
		if (event.key === 'Enter' && measureMode === 'path' && canFinishMeasurement &&
			!(event.target instanceof Element && event.target.closest('button, input, a, summary, select'))) {
			event.preventDefault();
			finishMeasurement();
		}
	}

	function exit() {
		if (dirty) exitDialog.showModal();
		else void goto('/admin/lab');
	}
</script>

<svelte:window bind:innerWidth={viewportWidth} onkeydown={handleKey} />

<div class="flex flex-1 flex-col overflow-hidden rounded-lg border border-ui-border-default bg-ui-bg-elevated text-ui-text-primary">
	<ProjectToolbar name={mockProject.name} {dirty} onSave={() => lastSaved = JSON.stringify(currentProject)} onExit={exit} />
	<MapStage bind:this={stage} {style} elements={currentElements} {selectedId} {directionPreview} {showCoverage} {placing}
		{shapeMode} {editableZone} measuring={measureMode !== null} {measurePoints} {cursor} measurements={visibleMeasurements}
		onReady={() => mapReady = true} onSelect={(id) => id ? openProperties(id) : selectElement(null)} onPlace={placeCamera}
		onShape={finishShape} onEditPolygon={editPolygon} onMeasurePoint={addMeasurePoint} onMeasureMove={(point) => cursor = point}>
		<p class="sr-only" role="status">{drawnShape}</p>
		{#if showElements}
			<FloatingPanel panel="elements" title="Project elements" onClose={closeElements}>
				<ElementsPanel {items} folders={currentProject.folders} {view} {destination} {selectedId}
					onView={(next) => view = next} onDestination={(id) => destination = id} onSelect={selectElement}
					onProperties={openProperties} onZoom={zoomTo} onMove={moveItem} onDelete={deleteItem}
					onCreateFolder={createFolder} onRemoveFolder={removeFolder} />
			</FloatingPanel>
		{/if}
		{#if showProperties}
			<FloatingPanel panel="properties" title="Properties" onClose={() => togglePanel('properties')}>
				<PropertiesPanel element={selected} canEditPolygon={editableZone !== null} {directionPreview} {showCoverage} onName={updateName} onDirectionPreview={(direction) => directionPreview = direction} onDirection={updateDirection} onCoverage={(visible) => showCoverage = visible}
					onKeep={(id) => { const item = temporaryMeasurements.find((measurement) => measurement.id === id); if (item) keepMeasurement(item); }} />
			</FloatingPanel>
		{/if}
		<MapToolbar elementsOpen={showElements} propertiesOpen={showProperties} {mapReady} {drawOpen} {measureOpen} active={activeTool}
			onTool={chooseTool} onToggle={togglePanel}>
			{#if drawOpen}
				<div id="map-draw-modes" bind:this={drawingTools} class="pointer-events-auto absolute bottom-full left-1/2 mb-2 grid w-60 -translate-x-1/2 grid-cols-4 gap-1 rounded-lg border border-ui-border-default bg-ui-bg-elevated p-1.5 shadow-lg" role="group" aria-label="Drawing tools">
					{#each Object.entries(shapeTools) as [tool, shape]}
						<button type="button"
							class="grid min-h-12 cursor-pointer place-items-center content-center gap-1 rounded-md px-0.5 text-xs font-semibold hover:bg-ui-interactive-hover"
							onclick={() => chooseShape(tool as ShapeTool)}>
							<svg aria-hidden="true" class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d={shape.icon} /></svg>
							{shape.label}
						</button>
					{/each}
				</div>
			{:else if measureOpen}
				<div id="map-measure-modes" class="pointer-events-auto absolute bottom-full left-1/2 mb-2 grid w-48 -translate-x-1/2 gap-1 rounded-lg border border-ui-border-default bg-ui-bg-elevated p-1.5 shadow-lg" role="group" aria-label="Measurement tools">
					<button type="button" class="cursor-pointer rounded px-2 py-1.5 text-left text-sm hover:bg-ui-interactive-hover" onclick={() => { measureOpen = false; measureMode = 'distance'; }}>Two-point distance</button>
					<button type="button" class="cursor-pointer rounded px-2 py-1.5 text-left text-sm hover:bg-ui-interactive-hover" onclick={() => { measureOpen = false; measureMode = 'path'; }}>Multi-point path</button>
					<label class="flex items-center gap-2 border-t border-ui-border-subtle px-2 py-1.5 text-xs"><input type="checkbox" bind:checked={measurementsVisible} /> Show measurements</label>
					{#if temporaryMeasurements.length}<button type="button" class="cursor-pointer rounded px-2 py-1.5 text-left text-xs hover:bg-ui-interactive-hover" onclick={() => { if (selected?.type === 'measurement' && selected.temporary) selectElement(null); temporaryMeasurements = []; }}>Clear temporary</button>{/if}
				</div>
			{:else if activeTool !== 'select'}
				<div class="pointer-events-auto absolute bottom-full left-1/2 mb-2 grid w-60 -translate-x-1/2 gap-1 rounded-lg border border-ui-border-default bg-ui-bg-elevated p-2.5 text-xs shadow-lg">
					<div class="flex items-baseline justify-between gap-2 font-bold">
						<span>{placing ? 'Place camera' : shapeMode ? shapeTools[shapeMode].label : measureMode === 'distance' ? 'Two-point distance' : 'Multi-point path'}</span>
						{#if measureMode && (segments.length || preview !== null)}<span class="tabular-nums">{formatDistance(segments.reduce((sum, distance) => sum + distance, preview ?? 0))}</span>{/if}
					</div>
					<p class="text-ui-text-secondary" aria-live="polite">{placing ? 'Click the map to place the camera.' : shapeMode ? shapeTools[shapeMode].instructions : measureMode === 'distance' ? (measurePoints.length ? 'Click the end point.' : 'Click the start point.') : 'Click to add a point. Enter to finish.'}</p>
					{#if destinationName}<p class="truncate text-ui-text-secondary" title={destinationName}>Folder: {destinationName}</p>{/if}
					<div class="flex justify-end gap-1">
						<button type="button" class="cursor-pointer rounded px-2 py-1 text-ui-text-link hover:bg-ui-interactive-hover" onclick={cancelTool}>Cancel</button>
						{#if measureMode === 'path'}<button type="button" class="rounded px-2 py-1 font-bold enabled:cursor-pointer enabled:hover:bg-ui-interactive-hover disabled:text-ui-disabled-text" disabled={!canFinishMeasurement} onclick={finishMeasurement}>Finish</button>{/if}
					</div>
				</div>
			{/if}
		</MapToolbar>
	</MapStage>
</div>

<dialog bind:this={exitDialog} aria-labelledby="exit-map-editor-title" class="m-auto w-[min(24rem,calc(100%-2rem))] rounded-lg border border-ui-border-default bg-ui-bg-elevated p-5 text-ui-text-primary shadow-lg backdrop:bg-ui-overlay">
	<h2 id="exit-map-editor-title" class="text-base font-bold">Exit project?</h2>
	<p class="mt-2 text-sm text-ui-text-secondary">Unsaved changes will be discarded.</p>
	<form method="dialog" class="mt-5 flex flex-wrap justify-end gap-2">
		<button class="min-h-9 cursor-pointer rounded-md border border-ui-border-default px-3 text-sm font-semibold hover:bg-ui-interactive-hover">Keep editing</button>
		<button type="button" class="min-h-9 cursor-pointer rounded-md bg-ui-primary px-3 text-sm font-bold text-ui-on-primary hover:bg-ui-primary-hover" onclick={() => { exitDialog.close(); void goto('/admin/lab'); }}>Exit project</button>
	</form>
</dialog>
