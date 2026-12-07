<script lang="ts">
	let { name, dirty, canUndo, canRedo, onUndo, onRedo, onSave, onExit }: {
		name: string;
		dirty: boolean;
		canUndo: boolean;
		canRedo: boolean;
		onUndo: () => void;
		onRedo: () => void;
		onSave: () => void;
		onExit: () => void;
	} = $props();

	const tool = 'min-h-9 rounded-md px-2.5 text-sm font-semibold enabled:cursor-pointer enabled:hover:bg-ui-interactive-hover disabled:text-ui-disabled-text sm:px-3';
</script>

<header class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-ui-border-default bg-ui-bg-elevated px-3 py-2.5 sm:px-4">
	<div class="min-w-0">
		<h1 class="truncate text-sm font-bold sm:text-base">{name}</h1>
		<p class="flex items-center gap-1.5 text-xs text-ui-text-secondary" role="status">
			<span class="size-1.5 rounded-full {dirty ? 'bg-ui-warning' : 'bg-ui-success'}" aria-hidden="true"></span>
			{dirty ? 'Unsaved changes' : 'Saved in this session'}
		</p>
	</div>
	<div class="ml-auto flex items-center gap-2">
		<div class="flex rounded-md border border-ui-border-default" role="group" aria-label="Edit history">
			<button type="button" class={tool} onclick={onUndo} disabled={!canUndo}>Undo</button>
			<button type="button" class={tool} onclick={onRedo} disabled={!canRedo}>Redo</button>
		</div>
		<button type="button" class="min-h-9 cursor-pointer rounded-md bg-ui-primary px-4 text-sm font-bold text-ui-on-primary hover:bg-ui-primary-hover active:bg-ui-primary-active" onclick={onSave}>Save</button>
		<button type="button" class="{tool} text-ui-text-secondary" onclick={onExit}>Exit</button>
	</div>
</header>
