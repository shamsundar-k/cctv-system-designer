<script lang="ts">
	let { name, dirty, onSave, onExit }: {
		name: string;
		dirty: boolean;
		onSave: () => void;
		onExit: () => void;
	} = $props();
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
		<button type="button" class="min-h-9 cursor-pointer rounded-md bg-ui-primary px-4 text-sm font-bold text-ui-on-primary hover:bg-ui-primary-hover active:bg-ui-primary-active" onclick={onSave}>Save</button>
		<button type="button" class="min-h-9 cursor-pointer rounded-md px-2.5 text-sm font-semibold text-ui-text-secondary hover:bg-ui-interactive-hover sm:px-3" onclick={onExit}>Exit</button>
	</div>
</header>
