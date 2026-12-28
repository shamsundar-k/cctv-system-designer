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
	import { PROJECT_MAP_ZOOM, type Project } from './project.ts';
	import { convertCameraToTarget, createCameraDraft, createFolderDraft, isPlaceableCameraModel, moveCameraToFolder, remapProjectDesignSelection,
		removeProjectFolder, replaceCameraModel, validateProjectDesign, type AssignedProjectDesignIds, type Coordinates,
		type ProjectCamera, type ProjectCameraModel, type ProjectDesign, type ProjectDesignSnapshot, type ProjectDesignSaveResult,
		type DoriThresholds, type ProjectDesignLoadResult, type ProjectDesignRequestError, type ProjectFolder } from './project-design.ts';

	let { project, style, design }: { project: Project; style: string | undefined; design: ProjectDesign } = $props();
	let mapStatus = $state<'loading' | 'ready' | 'error'>('loading');
	let viewportWidth = $state(640);
	let elementsOpen = $state(true);
	let propertiesOpen = $state(false);
	let activePanel = $state<Panel>('elements');
	let selectedId = $state<string | null>(null);
	let savedDesign = $state.raw<ProjectDesign>(untrack(() => design));
	let cameras = $state.raw<ProjectCamera[]>(untrack(() => targetCameras(savedDesign)));
	let folders = $state.raw<ProjectFolder[]>(untrack(() => savedDesign.folders));
	let inventoryView = $state<InventoryView>('types');
	let destination = $state<string | null>(null);
	let stage: ReturnType<typeof ProjectCameraMap>;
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
	const activeTool = $derived<MapTool>(pickerPurpose?.kind === 'placement' || placingModel ? 'camera' : 'select');
	const destinationName = $derived(folderOptions(folders).find(folder => folder.id === destination)?.path);
	const dirty = $derived(JSON.stringify(cameras) !== JSON.stringify(savedDesign.cameras) || JSON.stringify(folders) !== JSON.stringify(savedDesign.folders));
	const convertedLegacyAiming = $derived(savedDesign.cameras.some(camera => camera.aimMode === 'tilt'));

	function targetCameras(source: ProjectDesign) {
		const models = new Map(source.models.map(model => [model.id, model]));
		return source.cameras.map(camera => convertCameraToTarget(camera, models.get(camera.cameraModelId)));
	}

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
		cameras = targetCameras(next);
		folders = next.folders;
		selectedId = selection.selectedId;
		destination = selection.destination;
		hiddenCoverageIds = selection.hiddenCoverageIds;
	}

	async function saveDesign() {
		if (!dirty || busy || conflict || pickerPurpose) return;
		if (hasInvalidEdits()) {
			saveError = 'Correct the invalid camera settings before saving.';
			return;
		}
		const snapshot: ProjectDesignSnapshot = { folders, cameras, revision: savedDesign.revision };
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

	function selectCamera(id: string) {
		selectedId = id;
		openPanel('properties');
	}

	function clearSelection() {
		selectedId = null;
	}

	function cancelPlacement() {
		pickerPurpose = null;
		placingModelId = null;
		placementError = '';
	}

	function chooseTool(tool: MapTool) {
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
		cameras = [...cameras, camera];
		cancelPlacement();
		selectCamera(camera.id);
	}

	function updateCamera(updated: ProjectCamera) {
		cameras = cameras.map(camera => camera.id === updated.id ? updated : camera);
	}

	function applyDoriToAll(thresholds: DoriThresholds) {
		cameras = cameras.map(camera => ({ ...camera, doriThresholds: [...thresholds] }));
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
		if (destination === folder.id) destination = updated.parentId;
	}

	function moveCamera(item: ProjectCamera, folderId?: string) {
		const camera = cameras.find(candidate => candidate.id === item.id);
		if (!camera) return;
		const updated = moveCameraToFolder(camera, folderId ?? null, folders);
		if (updated && updated !== camera) updateCamera(updated);
	}

	function deleteCamera(item: ProjectCamera) {
		cameras = cameras.filter(camera => camera.id !== item.id);
		if (selectedId === item.id) clearSelection();
		setCoverageVisibility(item.id, true);
	}

	function zoomToCamera(item: ProjectCamera) {
		const camera = cameras.find(candidate => candidate.id === item.id);
		if (!camera || mapStatus !== 'ready') return;
		selectedId = camera.id;
		stage.zoomTo(camera.position);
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
		if (placingModel) {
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
		{#if convertedLegacyAiming}
			<p role="status" class="shrink-0 border-b border-ui-border-default px-3 py-2 text-xs text-ui-text-secondary">Existing direct-tilt cameras have been converted to target aiming. Review their target distances and heights before saving.</p>
		{/if}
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
		<ProjectCameraMap bind:this={stage} {style} center={[project.longitude, project.latitude]} zoom={PROJECT_MAP_ZOOM}
			{cameras} {selectedId} placing={!!placingModel} {coverages} {doriCoverages} {showFov} {showDori} {hiddenCoverageIds} onPlace={placeCamera}
			onSelect={(id) => id === null ? clearSelection() : selectCamera(id)}
			onReady={() => mapStatus = 'ready'} onError={mapUnavailable}>
			{#if !style || mapStatus !== 'ready'}
				<p role="status" class="pointer-events-none absolute top-3 left-1/2 z-10 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-lg border border-ui-border-default bg-ui-bg-elevated px-3 py-2 text-sm">
					{#if !style}The configured map style is unavailable.
					{:else if mapStatus === 'error'}The map could not load. Reload the page to try again.
					{:else}Loading map…{/if}
				</p>
			{/if}
			{#if showElements}
				<FloatingPanel panel="elements" title="Project elements" onClose={() => closePanel('elements')}>
					<ElementsPanel items={cameras} {folders} view={inventoryView} {destination} {selectedId}
						availableTypes={['camera']} folderNameMaxLength={100} canZoom={mapStatus === 'ready'}
						onView={(view) => inventoryView = view} onDestination={(id) => destination = id ?? null}
						onSelect={selectCamera} onProperties={selectCamera} onZoom={zoomToCamera}
						onMove={moveCamera} onDelete={deleteCamera} onCreateFolder={createFolder} onRemoveFolder={removeFolder} />
				</FloatingPanel>
			{/if}
			{#if showProperties}
				<FloatingPanel panel="properties" title="Properties" onClose={() => closePanel('properties')}>
					{#if selected}
						{#key `${selected.id}:${savedDesign.revision}`}
							<CameraPropertiesPanel camera={selected} model={selectedModel} onUpdate={updateCamera} onApplyDoriToAll={applyDoriToAll}
								coverage={coverages.get(selected.id)} dori={doriCoverages.get(selected.id)} coverageVisible={!hiddenCoverageIds.has(selected.id)}
								onCoverageVisibility={(visible) => { if (selectedId !== null) setCoverageVisibility(selectedId, visible); }}
								onChangeModel={() => { if (selectedId !== null) changeModel(selectedId); }} />
						{/key}
					{:else}
						<p class="text-sm text-ui-text-secondary">Select an element to view its properties.</p>
					{/if}
				</FloatingPanel>
			{/if}
			<MapToolbar elementsOpen={showElements} propertiesOpen={showProperties} mapReady={mapStatus === 'ready'}
				active={activeTool} availableTools={['select', 'camera']}
				onToggle={togglePanel} onTool={chooseTool}>
				{#if placingModel}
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
		</div>
	</div>
</main>

{#if pickerPurpose}
	<CameraModelPicker models={placeableModels} onPick={pickModel} onCancel={cancelPlacement} />
{/if}
