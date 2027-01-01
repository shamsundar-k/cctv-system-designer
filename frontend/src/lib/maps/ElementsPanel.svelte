<script lang="ts" generics="Item extends InventoryElement, Folder extends InventoryFolder">
	import { tick } from 'svelte';
	import { elementTypes, filterInventoryItems, folderOptions, matchingInventoryFolders, type InventoryElement,
		type InventoryElementType, type InventoryFolder, type InventoryView } from './inventory.ts';

	let { items, folders, view, destination, selectedId, cascade = false, onFolderColor, availableTypes = ['camera','line','zone','measurement'],
		folderNameMaxLength = 60, canZoom = true, itemDetails, onView, onDestination, onSelect, onProperties,
		onZoom, onMove, onDelete, onCreateFolder, onRemoveFolder }: {
		cascade?:boolean;
		onFolderColor?:(id:string,color:string)=>void;
		items: Item[];
		folders: Folder[];
		view: InventoryView;
		destination: string | null | undefined;
		selectedId: string | null;
		availableTypes?: readonly InventoryElementType[];
		folderNameMaxLength?: number;
		canZoom?: boolean;
		itemDetails?: (item: Item) => string | undefined;
		onView: (view: InventoryView) => void;
		onDestination: (id: string | undefined) => void;
		onSelect: (id: string) => void;
		onProperties: (id: string) => void;
		onZoom: (item: Item) => void;
		onMove: (item: Item, folderId?: string) => void;
		onDelete: (item: Item) => void;
		onCreateFolder: (name: string, parentId?: string) => void;
		onRemoveFolder: (folder: Folder) => void;
	} = $props();

	let search = $state('');
	let types = $state<InventoryElementType[]>([]);
	const offeredTypes = $derived(elementTypes.filter(type => availableTypes.includes(type.type)));
	const visible = $derived(filterInventoryItems(items, search, types));
	const locations = $derived(folderOptions(folders));
	const visibleFolders = $derived(!search.trim() && !types.length ? folders : matchingInventoryFolders(folders, visible));

	type Target = { item: Item } | { folder: Folder };
	type Action = { kind: 'new'; parentId?: string } | { kind: 'move' | 'delete'; item: Item } | { kind: 'remove'; folder: Folder };
	let target = $state.raw<Target>();
	let action = $state.raw<Action>();
	let menu: HTMLDivElement;
	let dialog: HTMLDialogElement;
	let value = $state('');
	let formError = $state('');
	const smallButton = 'cursor-pointer rounded-md border border-ui-border-default px-2 py-1.5 text-xs font-semibold hover:bg-ui-interactive-hover';
	const menuButton = 'block w-full cursor-pointer rounded px-2.5 py-1.5 text-left text-sm hover:bg-ui-interactive-hover';
	const views = [{ id: 'types', label: 'By type' }, { id: 'folders', label: 'Folders' }] as const;

	async function openMenu(event: MouseEvent, next: Target) {
		event.preventDefault();
		target = next;
		const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
		const pointerMenu = event.type === 'contextmenu' && (event.clientX !== 0 || event.clientY !== 0);
		const x = pointerMenu ? event.clientX : rect.right;
		const y = pointerMenu ? event.clientY : rect.bottom;
		menu.style.left = `${Math.max(8, Math.min(x, window.innerWidth - 184))}px`;
		menu.style.top = `${Math.max(8, Math.min(y, window.innerHeight - 180))}px`;
		await tick();
		if (!menu.matches(':popover-open')) menu.showPopover();
		menu.querySelector('button')?.focus();
	}

	async function edit(next: Action) {
		menu.hidePopover();
		action = next;
		value = next.kind === 'move' ? next.item.folderId ?? '' : '';
		formError = '';
		await tick();
		dialog.showModal();
	}

	function submit(event: SubmitEvent) {
		event.preventDefault();
		if (action?.kind === 'new' && !value.trim()) { formError = 'Enter a folder name.'; return; }
		if (action?.kind === 'new') onCreateFolder(value.trim(), action.parentId);
		if (action?.kind === 'move') onMove(action.item, value || undefined);
		if (action?.kind === 'delete') onDelete(action.item);
		if (action?.kind === 'remove') onRemoveFolder(action.folder);
		dialog.close();
	}
</script>

<div class="grid gap-2">
	<div class="grid grid-cols-2 rounded-md border border-ui-border-default p-0.5" role="group" aria-label="Group project elements">
		{#each views as { id, label } (id)}
			<button type="button" aria-pressed={view === id} class="cursor-pointer rounded px-2 py-1.5 text-xs font-bold hover:bg-ui-interactive-hover aria-pressed:bg-ui-selected-bg" onclick={() => onView(id)}>{label}</button>
		{/each}
	</div>
	<div class="flex items-start gap-1.5">
		<input type="search" aria-label="Find an element" placeholder="Find an element" bind:value={search} class="min-w-0 flex-1 rounded-md border border-ui-border-default bg-ui-bg-surface px-2 py-1.5 text-sm" />
		{#if offeredTypes.length > 1}<details class="relative shrink-0">
			<summary class={smallButton}>Types{types.length ? ` · ${types.length}` : ''}</summary>
			<div class="absolute right-0 z-10 mt-1 grid w-max gap-2 rounded-md border border-ui-border-default bg-ui-bg-elevated p-2.5 shadow-lg">
				{#each offeredTypes as { type, label }}
					<label class="flex items-center gap-2 text-xs">
						<input type="checkbox" checked={types.includes(type)} onchange={(event) => types = event.currentTarget.checked ? [...types, type] : types.filter((item) => item !== type)} />{label}
					</label>
				{/each}
				<button type="button" class={smallButton} onclick={() => types = []}>Show all types</button>
			</div>
		</details>{/if}
	</div>
	{#if view === 'folders'}
		<div class="grid gap-2 border-b border-ui-border-subtle pb-2">
			<button type="button" class="{smallButton} justify-self-start" onclick={() => edit({ kind: 'new' })}>+ New folder</button>
			{#if folders.length}
				<label class="flex items-center gap-2 text-xs text-ui-text-secondary">
					<span class="shrink-0">New items go to</span>
					<select class="min-w-0 flex-1 rounded-md border border-ui-border-default bg-ui-bg-surface px-1.5 py-1 text-ui-text-primary" value={destination ?? ''} onchange={(event) => onDestination(event.currentTarget.value || undefined)}>
						<option value="">Project root</option>
						{#each locations as folder (folder.id)}<option value={folder.id}>{folder.path}</option>{/each}
					</select>
				</label>
			{/if}
		</div>
	{/if}
</div>

{#snippet row(item: Item)}
	{@const details = itemDetails?.(item)}
	<li class="flex items-center gap-0.5 rounded-md border border-transparent hover:bg-ui-interactive-hover" class:bg-ui-selected-bg={selectedId === item.id} oncontextmenu={(event) => openMenu(event, { item })}>
		<button type="button" aria-pressed={selectedId === item.id} onclick={() => onSelect(item.id)} title={item.name} class="flex min-h-9 min-w-0 flex-1 cursor-pointer items-center gap-2 px-1.5 text-left">
			<span class="grid size-5 shrink-0 place-items-center rounded bg-ui-bg-subtle text-ui-text-link" aria-hidden="true">
				{#if item.type === 'camera'}●{:else if item.type === 'line'}╱{:else if item.type === 'zone'}□{:else}↔{/if}
			</span>
			<span class="min-w-0 flex-1 truncate text-xs font-semibold">{item.name}</span>
			{#if details}
				<span class="shrink-0 text-xs tabular-nums text-ui-text-secondary">{details}</span>
			{/if}
		</button>
		<button type="button" aria-label={`Actions for ${item.name}`} aria-haspopup="true" class="size-7 shrink-0 cursor-pointer rounded hover:bg-ui-bg-elevated" onclick={(event) => openMenu(event, { item })}>⋯</button>
	</li>
{/snippet}

{#snippet folderRows(parentId?: string)}
	{#each visibleFolders.filter((folder) => (folder.parentId ?? undefined) === parentId) as folder (folder.id)}
		<div class="relative">
			<details open>
				<summary class="cursor-pointer truncate rounded py-1.5 pr-8 text-xs font-bold hover:bg-ui-interactive-hover" style:color={folder.style?.color} title={folder.name}>{folder.name}</summary>
				<div class="ml-1.5 border-l border-ui-border-subtle pl-1.5">
					{@render folderRows(folder.id)}
					<ul>
						{#each visible.filter((item) => item.folderId === folder.id) as item (item.id)}
							{@render row(item)}
						{/each}
					</ul>
				</div>
			</details>
			<button type="button" aria-label={`Actions for folder ${folder.name}`} aria-haspopup="true" class="absolute top-0 right-0 size-7 cursor-pointer rounded hover:bg-ui-interactive-hover" onclick={(event) => openMenu(event, { folder })}>⋯</button>
		</div>
	{/each}
{/snippet}

<div class="mt-3 grid gap-2">
	{#if view === 'types'}
		{#each offeredTypes as { type, label } (type)}
			{@const group = visible.filter((item) => item.type === type)}
			{#if group.length}
				<details open class="border-b border-ui-border-subtle pb-1">
					<summary class="cursor-pointer py-1.5 text-xs font-bold">{label} <span class="ml-1 font-normal text-ui-text-secondary">{group.length}</span></summary>
					<ul aria-label={label}>{#each group as item (item.id)}{@render row(item)}{/each}</ul>
				</details>
			{/if}
		{/each}
	{:else}
		{@render folderRows()}
		<ul aria-label="Project root">{#each visible.filter((item) => !item.folderId) as item (item.id)}{@render row(item)}{/each}</ul>
	{/if}
	{#if !visible.length}
		<p class="text-xs text-ui-text-secondary">{search.trim() || types.length ? 'No elements match your filters.' : 'No elements placed yet.'}</p>
	{/if}
</div>

<div bind:this={menu} popover="auto" class="fixed m-0 w-44 rounded-lg border border-ui-border-default bg-ui-bg-elevated p-1 text-ui-text-primary shadow-lg">
	{#if target && 'item' in target}
		{@const item = target.item}
		<button type="button" class={menuButton} onclick={() => { menu.hidePopover(); onProperties(item.id); }}>Properties</button>
		<button type="button" class="{menuButton} disabled:cursor-not-allowed disabled:text-ui-disabled-text" disabled={!canZoom} onclick={() => { menu.hidePopover(); onZoom(item); }}>Zoom to</button>
		<button type="button" class={menuButton} onclick={() => edit({ kind: 'move', item })}>Move to folder</button>
		<button type="button" class="{menuButton} border-t border-ui-border-subtle text-ui-error" onclick={() => edit({ kind: 'delete', item })}>Delete</button>
	{:else if target && 'folder' in target}
		{@const folder = target.folder}
		<button type="button" class={menuButton} onclick={() => edit({ kind: 'new', parentId: folder.id })}>New subfolder</button>
		{#if onFolderColor}
			<label class={menuButton}>Folder color <input type="color" value={folder.style?.color ?? '#0284c7'} onchange={e=>onFolderColor?.(folder.id,e.currentTarget.value)} /></label>
		{/if}
		<button type="button" class="{menuButton} text-ui-error" onclick={() => edit({ kind: 'remove', folder })}>Remove folder</button>
	{/if}
</div>

<dialog bind:this={dialog} aria-labelledby="inventory-action" class="m-auto w-[min(23rem,calc(100%-2rem))] rounded-lg border border-ui-border-default bg-ui-bg-elevated p-4 text-ui-text-primary shadow-lg backdrop:bg-ui-overlay">
	<form class="grid gap-3" onsubmit={submit}>
		<h3 id="inventory-action" class="font-bold">
			{action?.kind === 'new' ? 'New folder' : action?.kind === 'move' ? 'Move to folder' : action?.kind === 'delete' ? `Delete ${action.item.name}?` : action?.kind === 'remove' ? `Remove ${action.folder.name}?` : ''}
		</h3>
		{#if action?.kind === 'new'}
			<label class="grid gap-1 text-sm">Folder name<input required maxlength={folderNameMaxLength} bind:value class="rounded-md border border-ui-border-default bg-ui-bg-surface px-2 py-1.5" /></label>
			{#if formError}<p role="alert" class="text-xs text-ui-error">{formError}</p>{/if}
		{:else if action?.kind === 'move'}
			<label class="grid gap-1 text-sm">Destination<select bind:value class="rounded-md border border-ui-border-default bg-ui-bg-surface px-2 py-1.5"><option value="">Project root</option>{#each locations as folder (folder.id)}<option value={folder.id}>{folder.path}</option>{/each}</select></label>
		{:else if action?.kind === 'delete'}
			<p class="text-sm text-ui-text-secondary">This removes the element from the project and the map.</p>
		{:else if action?.kind === 'remove'}
			<p class="text-sm text-ui-text-secondary">{cascade ? 'This deletes all nested folders and their elements when you save.' : 'Elements and subfolders will move up one level.'}</p>
		{/if}
		<div class="flex justify-end gap-2">
			<button type="button" class={smallButton} onclick={() => dialog.close()}>Cancel</button>
			<button type="submit" class={smallButton}>{action?.kind === 'new' ? 'Create' : action?.kind === 'move' ? 'Move' : action?.kind === 'delete' ? 'Delete' : 'Remove'}</button>
		</div>
	</form>
</dialog>
