<script lang="ts">
	import { goto } from '$app/navigation';
	import ElementsPanel from './ElementsPanel.svelte';
	import FloatingPanel from './FloatingPanel.svelte';
	import MapStage from './MapStage.svelte';
	import MapToolbar, { type Panel } from './MapToolbar.svelte';
	import ProjectToolbar from './ProjectToolbar.svelte';
	import PropertiesPanel from './PropertiesPanel.svelte';
	import { mockProject, type Coordinates, type MapElement } from './mock-project';

	let { style }: { style: string } = $props();

	let currentElements = $state.raw<MapElement[]>(mockProject.elements);
	let lastSaved = $state(JSON.stringify(mockProject.elements));
	let past = $state.raw<MapElement[][]>([]);
	let future = $state.raw<MapElement[][]>([]);
	const dirty = $derived(JSON.stringify(currentElements) !== lastSaved);

	let selectedId = $state<string | null>(null);
	let directionPreview = $state<number | null>(null);
	let showCoverage = $state(true);
	let placing = $state(false);
	let exitDialog: HTMLDialogElement;
	let nextCamera = mockProject.elements.filter((element) => element.type === 'camera').length + 1;
	const selected = $derived(currentElements.find((element) => element.id === selectedId));

	let viewportWidth = $state(640);
	let elementsOpen = $state(true);
	let propertiesOpen = $state(false);
	let activePanel = $state<Panel>('elements');
	const narrow = $derived(viewportWidth < 640);
	const showElements = $derived(!placing && elementsOpen && (!narrow || !propertiesOpen || activePanel === 'elements'));
	const showProperties = $derived(!placing && propertiesOpen && (!narrow || !elementsOpen || activePanel === 'properties'));

	function togglePanel(panel: Panel) {
		if (panel === 'elements') {
			elementsOpen = !showElements;
			if (narrow && elementsOpen) propertiesOpen = false;
		} else {
			directionPreview = null;
			propertiesOpen = !showProperties;
			if (narrow && propertiesOpen) elementsOpen = false;
		}
		activePanel = panel;
	}

	function selectElement(id: string | null) {
		selectedId = id;
		directionPreview = null;
		if (id) {
			propertiesOpen = true;
			if (narrow) elementsOpen = false;
			activePanel = 'properties';
		}
	}

	function commit(next: MapElement[]) {
		past = [...past, currentElements];
		currentElements = next;
		future = [];
	}

	function restore(next: MapElement[]) {
		currentElements = next;
		directionPreview = null;
		if (!next.some((element) => element.id === selectedId)) selectedId = null;
	}

	function undo() {
		const previous = past.at(-1);
		if (!previous) return;
		future = [...future, currentElements];
		past = past.slice(0, -1);
		restore(previous);
	}

	function redo() {
		const next = future.at(-1);
		if (!next) return;
		past = [...past, currentElements];
		future = future.slice(0, -1);
		restore(next);
	}

	function placeCamera(position: Coordinates) {
		const number = nextCamera++;
		const id = `camera-${number}`;
		commit([...currentElements, { id, type: 'camera', name: `Camera ${number}`, position, direction: 0 }]);
		placing = false;
		selectElement(id);
	}

	function updateName(name: string) {
		if (!selected || selected.name === name) return;
		commit(currentElements.map((element) => element.id === selectedId ? { ...element, name } : element));
	}

	function updateDirection(direction: number) {
		directionPreview = null;
		if (selected?.type !== 'camera' || selected.direction === direction) return;
		commit(currentElements.map((element) => element.id === selectedId && element.type === 'camera' ? { ...element, direction } : element));
	}

	function exit() {
		if (dirty) exitDialog.showModal();
		else void goto('/admin/lab');
	}
</script>

<svelte:window bind:innerWidth={viewportWidth} onkeydown={(event) => {
	if (event.key === 'Escape' && placing) {
		event.preventDefault();
		placing = false;
	}
}} />

<div class="flex flex-1 flex-col overflow-hidden rounded-lg border border-ui-border-default bg-ui-bg-elevated text-ui-text-primary">
	<ProjectToolbar name={mockProject.name} {dirty} canUndo={past.length > 0} canRedo={future.length > 0} onUndo={undo} onRedo={redo} onSave={() => lastSaved = JSON.stringify(currentElements)} onExit={exit} />
	<MapStage {style} elements={currentElements} {selectedId} {directionPreview} {showCoverage} {placing} onSelect={selectElement} onPlace={placeCamera}>
		{#if showElements}
			<FloatingPanel panel="elements" title="Elements" onClose={() => togglePanel('elements')}>
				<ElementsPanel elements={currentElements} {selectedId} onSelect={selectElement} onAddCamera={() => placing = true} />
			</FloatingPanel>
		{/if}
		{#if showProperties}
			<FloatingPanel panel="properties" title="Properties" onClose={() => togglePanel('properties')}>
				<PropertiesPanel element={selected} {directionPreview} {showCoverage} onName={updateName} onDirectionPreview={(direction) => directionPreview = direction} onDirection={updateDirection} onCoverage={(visible) => showCoverage = visible} />
			</FloatingPanel>
		{/if}
		{#if placing}
			<div class="absolute top-3 left-3 z-10 flex max-w-[calc(100%-4rem)] flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-ui-border-default bg-ui-bg-elevated px-3 py-1.5 shadow-md">
				<p class="text-sm font-semibold" role="status">Choose a point on the map to place the camera.</p>
				<button type="button" class="min-h-8 cursor-pointer rounded-md px-2 text-sm font-semibold text-ui-text-link hover:bg-ui-interactive-hover" onclick={() => placing = false}>Cancel</button>
			</div>
		{/if}
		<MapToolbar elementsOpen={showElements} propertiesOpen={showProperties} {placing} onToggle={togglePanel} />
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
