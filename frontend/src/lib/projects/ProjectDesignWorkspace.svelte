<script lang="ts">
	import { beforeNavigate } from '$app/navigation';
	import { untrack } from 'svelte';
	import { doriLevels } from '#lib/camera-fov/dori.ts';
	import ElementsPanel from '#lib/maps/ElementsPanel.svelte';
	import FloatingPanel from '#lib/maps/FloatingPanel.svelte';
	import { folderOptions, type InventoryView } from '#lib/maps/inventory.ts';
	import MapToolbar, { type MapTool, type Panel } from '#lib/maps/MapToolbar.svelte';
	import ProjectToolbar from '#lib/maps/ProjectToolbar.svelte';
	import CameraModelPicker from './CameraModelPicker.svelte';
	import CameraPropertiesPanel from './CameraPropertiesPanel.svelte';
	import ProjectCameraMap from './ProjectCameraMap.svelte';
	import { calculateCameraCoverage } from './camera-coverage.ts';
	import { calculateCameraDori } from './camera-dori.ts';
	import ElementStyle from './ElementStyle.svelte';
	import { kinds, distance, type Kind, type Shape } from './shapes.ts';
	import { type Project } from './project.ts';
	import { createCameraDraft, createFolderDraft, isPlaceableCameraModel, moveCameraToFolder, remapProjectDesignSelection,
		removeProjectFolder, replaceCameraModel, validateProjectDesign, type AssignedProjectDesignIds, type Coordinates,
		type ProjectCamera, type ProjectCameraModel, type ProjectDesign, type ProjectDesignSnapshot, type ProjectDesignSaveResult,
		type ProjectDesignLoadResult, type ProjectDesignRequestError, type ProjectFolder } from './project-design.ts';

	let { project, style, design }: { project: Project; style: string | undefined; design: ProjectDesign } = $props();
	let blank = $state(false);
	const blankStyle: import('maplibre-gl').StyleSpecification = {
		version:8, sources:{}, layers:[{id:'paper',type:'background',paint:{'background-color':'#e2e8f0'}}]
	};
	let mapStatus = $state<'loading' | 'ready' | 'error'>('loading');
	let viewportWidth = $state(640);
	let elementsOpen = $state(true);
	let propertiesOpen = $state(false);
	let activePanel = $state<Panel>('elements');
	let selectedId = $state<string | null>(null);
	let savedDesign = $state.raw<ProjectDesign>(untrack(() => design));
	let cameras = $state.raw<ProjectCamera[]>(untrack(() => savedDesign.cameras));
	let folders = $state.raw<ProjectFolder[]>(untrack(() => savedDesign.folders));
	let shapes = $state.raw<Shape[]>(untrack(() => savedDesign.shapes));
	let drawing = $state<Kind|null>(null);
	let drawOpen = $state(false);
	let draft = $state.raw<Coordinates[]>([]);
	const selectedShape = $derived(shapes.find(item=>item.id===selectedId));
	const items = $derived([...cameras,...shapes]);

	function updateShape(item:Shape) {
		shapes = shapes.map(shape=>shape.id===item.id ? item : shape);
	}

	function finishDrawing() {
		if (!drawing) return;
		const shape:Shape = {
			id:drawing+':new:'+crypto.randomUUID(), type:drawing, folderId:destination,
			name:drawing[0].toUpperCase()+drawing.slice(1)+' '+(shapes.filter(s=>s.type===drawing).length+1),
			points:drawing==='circle' ? [draft[0]] : draft,
			...(drawing==='circle' ? {radius:distance(draft[0],draft[1])} : {})
		};
		shapes=[...shapes,shape];
		cancelPlacement();
		selectElement(shape.id);
	}

	function place(position:Coordinates) {
		if (!drawing) return placeCamera(position);
		const last=draft.at(-1);
		if (last && last[0]===position[0] && last[1]===position[1]) return;
		if (drawing==='rectangle' && last && (last[0]===position[0] || last[1]===position[1])) return;
		if (drawing==='polygon' && draft.length>=3 && draft[0][0]===position[0] && draft[0][1]===position[1]) return finishDrawing();
		draft=[...draft,position];
		if (drawing==='marker' || (drawing!=='path' && drawing!=='polygon' && draft.length===2)) finishDrawing();
	}

	let inventoryView = $state<InventoryView>('types');
	let destination = $state<string | null>(null);
	let stage = $state.raw<ReturnType<typeof ProjectCameraMap>>();
	let pickerPurpose = $state<{ kind: 'placement' } | { kind: 'change'; cameraId: string } | null>(null);
	let placingModelId = $state<string | null>(null);
	let placementError = $state('');
	let showFov = $state(true);
	let showDori = $state(false);
	let hiddenCoverageIds = $state.raw<Set<string>>(new Set());
	let saving = $state(false);
	let reloading = $state(false);
	let saveError = $state('');
	let conflict = $state(false);
	const busy = $derived(saving || reloading);
	const dataUrl = $derived(`/dashboard/projects/${project.id}/design/data`);
	const narrow = $derived(viewportWidth < 640);
	const showElements = $derived(elementsOpen && (!narrow || !propertiesOpen || activePanel === 'elements'));
	const showProperties = $derived(propertiesOpen && (!narrow || !elementsOpen || activePanel === 'properties'));
	const selected = $derived(cameras.find(camera => camera.id === selectedId));
	const modelsById = $derived(new Map(savedDesign.models.map(model => [model.id, model])));
	const selectedModel = $derived(selected ? modelsById.get(selected.cameraModelId) : undefined);
	const coverages = $derived(new Map(cameras.map(camera => [camera.id, calculateCameraCoverage(camera, modelsById.get(camera.cameraModelId))])));
	const doriCoverages = $derived(new Map(cameras.map(camera => [camera.id,
		calculateCameraDori(camera, modelsById.get(camera.cameraModelId), coverages.get(camera.id))])));
	const placeableModels = $derived(savedDesign.models.filter(isPlaceableCameraModel));
	const placingModel = $derived(placeableModels.find(model => model.id === placingModelId));
	const activeTool = $derived<MapTool>(drawOpen ? 'draw' : pickerPurpose?.kind === 'placement' || placingModel ? 'camera' : 'select');
	const destinationName = $derived(folderOptions(folders).find(folder => folder.id === destination)?.path);
	const dirty = $derived(JSON.stringify(shapes)!==JSON.stringify(savedDesign.shapes) || JSON.stringify(cameras) !== JSON.stringify(savedDesign.cameras) || JSON.stringify(folders) !== JSON.stringify(savedDesign.folders));
	function hasInvalidEdits() {
		return document.querySelector('#map-panel-properties [aria-invalid="true"]') !== null;
	}

	beforeNavigate(navigation => {
		if (!dirty && !busy && !hasInvalidEdits()) return;
		if (navigation.type === 'leave') {
			navigation.cancel();
			return;
		}
		if (busy || !window.confirm('This project has unsaved changes. Leave without saving?')) navigation.cancel();
	});

	function applySavedDesign(next: ProjectDesign, assignedIds: AssignedProjectDesignIds) {
		const selection = remapProjectDesignSelection(next, assignedIds, selectedId, destination, hiddenCoverageIds);
		savedDesign = next;
		cameras = next.cameras;
		folders = next.folders;
		shapes = next.shapes;
		const shapeId = selectedId && (assignedIds.shapes?.[selectedId] ?? selectedId);
		selectedId = shapes.some(item=>item.id===shapeId) ? shapeId : selection.selectedId;
		destination = selection.destination;
		hiddenCoverageIds = selection.hiddenCoverageIds;
	}

	async function saveDesign() {
		if (!dirty || busy || conflict || pickerPurpose) return;
		if (hasInvalidEdits()) {
			saveError = 'Correct the invalid camera settings before saving.';
			return;
		}
		const snapshot: ProjectDesignSnapshot = { folders, cameras, shapes, revision: savedDesign.revision };
		const validation = validateProjectDesign(snapshot);
		if (validation) { saveError = validation; return; }
		saving = true;
		saveError = '';
		try {
			const response = await fetch(dataUrl, {
				method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(snapshot)
			});
			const result = await response.json() as ProjectDesignSaveResult | ProjectDesignRequestError;
			if (response.ok && result.status === 'saved' && !validateProjectDesign(result.design)) {
				applySavedDesign(result.design, result.assignedIds);
				conflict = false;
			} else if (result.status === 'conflict') {
				conflict = true;
				saveError = 'This project was changed in another session. Your edits are still open. Reload the saved design to continue from the latest version.';
			} else if (result.status === 'invalid' || result.status === 'error') {
				saveError = result.message;
			} else if (result.status === 'not-found') {
				saveError = 'Project not found or no longer accessible. Your edits are still open.';
			} else {
				saveError = 'Unable to confirm the save. Your edits are still open. Please try again.';
			}
		} catch {
			saveError = 'Unable to confirm the save. Your edits are still open. Please try again.';
		} finally {
			saving = false;
		}
	}

	async function reloadSavedDesign() {
		if (busy || ((dirty || hasInvalidEdits()) && !window.confirm('Reload the saved design and discard your unsaved changes?'))) return;
		reloading = true;
		try {
			const response = await fetch(dataUrl, { headers: { accept: 'application/json' }, cache: 'no-store' });
			const result = await response.json() as ProjectDesignLoadResult;
			if (response.ok && result.status === 'loaded' && !validateProjectDesign(result.design)) {
				cancelPlacement();
				applySavedDesign(result.design, { cameras: {}, folders: {} });
				conflict = false;
				saveError = '';
			} else {
				saveError = result.status === 'error' ? result.message : 'The saved design could not be loaded. Your edits are still open.';
			}
		} catch {
			saveError = 'The saved design could not be loaded. Your edits are still open.';
		} finally {
			reloading = false;
		}
	}

	function closePanel(panel: Panel) {
		if (panel === 'elements') elementsOpen = false;
		else propertiesOpen = false;
	}

	function openPanel(panel: Panel) {
		activePanel = panel;
		if (panel === 'elements') {
			elementsOpen = true;
			if (narrow) propertiesOpen = false;
		} else {
			propertiesOpen = true;
			if (narrow) elementsOpen = false;
		}
	}

	function togglePanel(panel: Panel) {
		if (panel === 'elements' ? showElements : showProperties) closePanel(panel);
		else openPanel(panel);
	}

	function selectElement(id: string) {
		selectedId = id;
		openPanel('properties');
	}

	function clearSelection() {
		selectedId = null;
	}

	function cancelPlacement() {
		drawing=null;
		draft=[];
		drawOpen=false;
		pickerPurpose = null;
		placingModelId = null;
		placementError = '';
	}

	function chooseTool(tool: MapTool) {
		if (tool === 'draw') {
			const open=!drawOpen;
			cancelPlacement();
			drawOpen=open;
			if (open && narrow) { propertiesOpen=false; elementsOpen=false; }
			return;
		}
		if (drawOpen) cancelPlacement();
		if (tool === 'camera' && mapStatus === 'ready') {
			if (placingModel) cancelPlacement();
			else pickerPurpose = { kind: 'placement' };
		} else if (tool === 'select') {
			cancelPlacement();
			clearSelection();
		}
	}

	function pickModel(model: ProjectCameraModel) {
		if (!pickerPurpose || !isPlaceableCameraModel(model)) return;
		if (pickerPurpose.kind === 'placement') {
			placingModelId = model.id;
			placementError = '';
		} else {
			const id = pickerPurpose.cameraId;
			const camera = cameras.find(candidate => candidate.id === id);
			if (camera) {
				const updated = replaceCameraModel(camera, model);
				if (updated) updateCamera(updated);
			}
		}
		pickerPurpose = null;
	}

	function placeCamera(position: Coordinates) {
		if (!placingModel || mapStatus !== 'ready') return;
		const camera = createCameraDraft(cameras, placingModel, position, destination);
		if (!camera) {
			placementError = 'Choose a camera location within the supported map area.';
			return;
		}
		cameras = [...cameras, {...camera,doriThresholds:savedDesign.thresholds}];
		cancelPlacement();
		selectElement(camera.id);
	}

	function updateCamera(updated: ProjectCamera) {
		cameras = cameras.map(camera => camera.id === updated.id ? updated : camera);
	}

	function createFolder(name: string, parentId?: string) {
		const folder = createFolderDraft(folders, name, parentId ?? null);
		if (folder) folders = [...folders, folder];
	}

	function removeFolder(folder: ProjectFolder) {
		const updated = removeProjectFolder(folders, cameras, folder.id);
		if (!updated) return;
		folders = updated.folders;
		cameras = updated.cameras;
		shapes = shapes.filter(s=>!s.folderId || !updated.ids.has(s.folderId));
		if (![...updated.cameras,...shapes].some(i=>i.id===selectedId)) clearSelection();
		if (destination && updated.ids.has(destination)) destination = updated.parentId;
	}

	function moveElement(item: ProjectCamera|Shape, folderId?: string) {
		if (item.type!=='camera') return updateShape({...item,folderId:folderId ?? null});
		const camera = cameras.find(candidate => candidate.id === item.id);
		if (!camera) return;
		const updated = moveCameraToFolder(camera, folderId ?? null, folders);
		if (updated && updated !== camera) updateCamera(updated);
	}

	function deleteElement(item: ProjectCamera|Shape) {
		shapes = shapes.filter(shape=>shape.id!==item.id);
		cameras = cameras.filter(camera => camera.id !== item.id);
		if (selectedId === item.id) clearSelection();
		setCoverageVisibility(item.id, true);
	}

	function zoomToElement(item: ProjectCamera|Shape) {
		if (item.type!=='camera') {selectedId=item.id; stage?.zoomTo(item.points[0]); return;}
		const camera = cameras.find(candidate => candidate.id === item.id);
		if (!camera || mapStatus !== 'ready') return;
		selectedId = camera.id;
		stage?.zoomTo(camera.position);
	}

	function setCoverageVisibility(cameraId: string, visible: boolean) {
		const next = new Set(hiddenCoverageIds);
		if (visible) next.delete(cameraId);
		else next.add(cameraId);
		hiddenCoverageIds = next;
	}

	function changeModel(cameraId: string) {
		cancelPlacement();
		pickerPurpose = { kind: 'change', cameraId };
	}

	function handleKey(event: KeyboardEvent) {
		if (busy || event.key !== 'Escape' || event.defaultPrevented || pickerPurpose || document.querySelector('dialog[open], [popover]:popover-open')) return;
		if (placingModel || drawOpen) {
			event.preventDefault();
			cancelPlacement();
		} else if (selectedId !== null) {
			event.preventDefault();
			clearSelection();
		}
	}

	function mapUnavailable() {
		if (mapStatus !== 'ready') mapStatus = 'error';
	}

</script>

<svelte:window bind:innerWidth={viewportWidth} onkeydown={handleKey} />

<main class="flex h-dvh flex-col px-3 pt-2 pb-3">
	<div class="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-ui-border-default bg-ui-bg-elevated text-ui-text-primary">
		<ProjectToolbar name={project.name} {dirty} {saving} saveDisabled={!dirty || busy || conflict} savedLabel="Saved"
			onSave={saveDesign} exitHref={`/dashboard/projects/${project.id}`} exitLabel="Back to project">
			{#snippet controls()}
				<label class="flex cursor-pointer items-center gap-2 text-sm font-semibold" title="Estimated FOV coverage on level ground">
					<input type="checkbox" bind:checked={showFov} class="size-4 cursor-pointer accent-ui-primary" /> Show FOV
				</label>
				<label class="flex cursor-pointer items-center gap-2 text-sm font-semibold" title="Estimated DORI pixel-density zones on level ground">
					<input type="checkbox" bind:checked={showDori} class="size-4 cursor-pointer accent-ui-primary" /> Show DORI
				</label>
				{#if showDori}
					<ul aria-label="DORI zone legend" class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ui-text-secondary">
						{#each doriLevels as level (level.name)}
							<li class="flex items-center gap-1"><span aria-hidden="true" class="size-2.5 shrink-0 rounded-sm" style:background={`var(--color-${level.color})`}></span>{level.name}</li>
						{/each}
					</ul>
				{/if}
			{/snippet}
		</ProjectToolbar>
		{#if saveError}
			<div role="alert" class="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-ui-border-default bg-ui-error-bg px-3 py-2 text-sm text-ui-error">
				<p class="min-w-0 flex-1">{saveError}</p>
				{#if conflict}
					<button type="button" disabled={busy} class="shrink-0 rounded-md border border-ui-border-default bg-ui-bg-elevated px-2.5 py-1.5 text-xs font-semibold text-ui-text-primary enabled:cursor-pointer enabled:hover:bg-ui-interactive-hover disabled:text-ui-disabled-text"
						onclick={reloadSavedDesign}>{reloading ? 'Reloading…' : 'Reload saved design'}</button>
				{/if}
			</div>
		{/if}
		<div class="flex min-h-0 flex-1 flex-col" inert={busy} aria-busy={busy}>
		{#key blank}
		<ProjectCameraMap bind:this={stage} style={blank ? blankStyle : style} center={[project.longitude, project.latitude]} zoom={project.zoom} {shapes} {draft}
			{cameras} {selectedId} placing={!!placingModel || !!drawing} {coverages} {doriCoverages} {showFov} {showDori} {hiddenCoverageIds} onPlace={place}
			onSelect={(id) => id === null ? clearSelection() : selectElement(id)}
			onReady={() => mapStatus = 'ready'} onError={mapUnavailable}>
			{#if blank && mapStatus === 'ready'}
				<p class="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 rounded bg-ui-bg-elevated p-2 text-xs">Blank canvas · No basemap</p>
			{:else if !style || mapStatus !== 'ready'}
				<p role="status" class="pointer-events-none absolute top-3 left-1/2 z-10 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-lg border border-ui-border-default bg-ui-bg-elevated px-3 py-2 text-sm">
					{#if !style}The configured map style is unavailable.
					{:else if mapStatus === 'error'}The map could not load.
					{:else}Loading map…{/if}
					{#if !blank}
						<button class="pointer-events-auto ml-2 underline" onclick={()=>{mapStatus='loading';blank=true;}}>Use blank canvas</button>
					{/if}
				</p>
			{/if}
			{#if showElements}
				<FloatingPanel panel="elements" title="Project elements" onClose={() => closePanel('elements')}>
					<ElementsPanel {items} cascade onFolderColor={(id,color)=>folders=folders.map(f=>f.id===id ? {...f,style:{...f.style,color}} : f)} {folders} view={inventoryView} {destination} {selectedId}
						availableTypes={['camera',...kinds]} folderNameMaxLength={100} canZoom={mapStatus === 'ready'}
						onView={(view) => inventoryView = view} onDestination={(id) => destination = id ?? null}
						onSelect={selectElement} onProperties={selectElement} onZoom={zoomToElement}
						onMove={moveElement} onDelete={deleteElement} onCreateFolder={createFolder} onRemoveFolder={removeFolder} />
				</FloatingPanel>
			{/if}
			{#if showProperties}
				<FloatingPanel panel="properties" title="Properties" onClose={() => closePanel('properties')}>
					{#if selected}
						{#key `${selected.id}:${savedDesign.revision}`}
							<ElementStyle style={selected.style} icon="dot" change={style=>selected && updateCamera({...selected,style})} />
							<CameraPropertiesPanel camera={selected} model={selectedModel} onUpdate={updateCamera}
								coverage={coverages.get(selected.id)} dori={doriCoverages.get(selected.id)} coverageVisible={!hiddenCoverageIds.has(selected.id)}
								onCoverageVisibility={(visible) => { if (selectedId !== null) setCoverageVisibility(selectedId, visible); }}
								onChangeModel={() => { if (selectedId !== null) changeModel(selectedId); }} />
						{/key}
					{:else if selectedShape}
						{@const shape=selectedShape}
						<div class="grid gap-3 text-sm">
							<label>Name<input class="w-full rounded border p-2" maxlength="100" required value={shape.name} oninput={e=>updateShape({...shape,name:e.currentTarget.value})}/></label>
							<ElementStyle style={shape.style} icon={shape.type==='marker'?'pin':undefined} change={style=>updateShape({...shape,style})}/>
							{#if shape.type==='circle'}
								<label>Radius (m)<input class="w-full rounded border p-2" type="number" min="0.001" step="any" value={shape.radius} oninput={e=>updateShape({...shape,radius:e.currentTarget.valueAsNumber})}/></label>
							{/if}
							{#each shape.points as point,i}
								<fieldset class="grid grid-cols-2 gap-1">
									<legend>Point {i+1}</legend>
									{#each ['Longitude','Latitude'] as axis,j}
										<label class="text-xs">{axis}<input type="number" step="any" class="w-full rounded border p-1" value={point[j]} onchange={e=>{
											const points=shape.points.slice();
											points[i]=[...point]; points[i][j]=e.currentTarget.valueAsNumber;
											if(Number.isFinite(points[i][j])) updateShape({...shape,points});
										}} /></label>
									{/each}
								</fieldset>
							{/each}
						</div>
					{:else}
						<p class="text-sm text-ui-text-secondary">Select an element to view its properties.</p>
					{/if}
				</FloatingPanel>
			{/if}
			<MapToolbar elementsOpen={showElements} propertiesOpen={showProperties} mapReady={mapStatus === 'ready'}
				active={activeTool} {drawOpen} availableTools={['select', 'camera','draw']}
				onToggle={togglePanel} onTool={chooseTool}>
				{#if drawOpen}
					<div id="map-draw-modes" class="pointer-events-auto absolute bottom-full left-1/2 mb-2 grid w-60 -translate-x-1/2 gap-2 rounded-lg border border-ui-border-default bg-ui-bg-elevated p-3 text-sm shadow-lg">
						{#if drawing}
							<p role="status">Draw {drawing} · {draft.length} points</p>
							<p class="text-xs">{drawing==='circle'?'Choose the center and a point on the edge.':drawing==='rectangle'?'Choose opposite corners.':drawing==='marker'?'Choose a location.':drawing==='line'?'Choose two endpoints.':'Choose at least three points, then finish.'}</p>
							<div class="flex justify-between">
								<button onclick={()=>draft=draft.slice(0,-1)} disabled={!draft.length}>Undo</button>
								{#if drawing==='path'||drawing==='polygon'}<button class="font-bold disabled:opacity-40" disabled={draft.length<3} onclick={finishDrawing}>Finish</button>{/if}
								<button onclick={cancelPlacement}>Cancel</button>
							</div>
						{:else}
							<div class="grid grid-cols-2 gap-2">
								{#each kinds as kind}
									<button class="rounded border border-ui-border-default p-2 capitalize hover:bg-ui-interactive-hover" onclick={()=>drawing=kind}>{kind}</button>
								{/each}
							</div>
						{/if}
					</div>
				{:else if placingModel}
					<div class="pointer-events-auto absolute bottom-full left-1/2 mb-2 grid w-60 -translate-x-1/2 gap-1.5 rounded-lg border border-ui-border-default bg-ui-bg-elevated p-2.5 text-xs shadow-lg">
						<p class="font-bold">Place camera</p>
						<p class="truncate font-semibold" title={placingModel.label}>{placingModel.label}</p>
						<p role="status" class="text-ui-text-secondary">Click the map to place the camera.</p>
						{#if destinationName}<p class="truncate text-ui-text-secondary" title={destinationName}>Folder: {destinationName}</p>{/if}
						{#if placementError}<p role="alert" class="text-ui-error">{placementError}</p>{/if}
						<button type="button" class="justify-self-end cursor-pointer rounded px-2 py-1 text-ui-text-link hover:bg-ui-interactive-hover" onclick={cancelPlacement}>Cancel</button>
					</div>
				{/if}
			</MapToolbar>
		</ProjectCameraMap>
		{/key}
		</div>
	</div>
</main>

{#if pickerPurpose}
	<CameraModelPicker models={placeableModels} onPick={pickModel} onCancel={cancelPlacement} />
{/if}
