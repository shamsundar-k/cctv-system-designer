<script lang="ts">
	import type { Snippet } from 'svelte';
	let { name, dirty, onSave, onExit, exitHref, exitLabel = 'Exit', controls,
		saving = false, saveDisabled = false, savedLabel = 'Saved in this session' }: {
		name: string;
		dirty?: boolean;
		onSave?: () => void;
		onExit?: () => void;
		exitHref?: string;
		exitLabel?: string;
		controls?: Snippet;
		saving?: boolean;
		saveDisabled?: boolean;
		savedLabel?: string;
	} = $props();
</script>

<header class="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-ui-border-default bg-ui-bg-elevated px-3 py-2.5 sm:px-4">
	<div class="min-w-0 flex-1">
		<h1 class="truncate text-sm font-bold sm:text-base">{name}</h1>
		{#if dirty === undefined}
			<p class="text-xs text-ui-text-secondary">Camera layout</p>
		{:else}
			<p class="flex items-center gap-1.5 text-xs text-ui-text-secondary" role="status">
				<span class="size-1.5 rounded-full {dirty || saving ? 'bg-ui-warning' : 'bg-ui-success'}" aria-hidden="true"></span>
				{saving ? 'Saving…' : dirty ? 'Unsaved changes' : savedLabel}
			</p>
		{/if}
	</div>
	{#if controls}
		<div class="order-3 flex w-full shrink-0 flex-wrap items-center gap-x-4 gap-y-2 sm:order-none sm:w-auto">
			{@render controls()}
		</div>
	{/if}
	<div class="ml-auto flex shrink-0 items-center gap-2">
		{#if onSave}
			<button type="button" class="min-h-9 rounded-md bg-ui-primary px-4 text-sm font-bold text-ui-on-primary enabled:cursor-pointer enabled:hover:bg-ui-primary-hover enabled:active:bg-ui-primary-active disabled:bg-ui-disabled-bg disabled:text-ui-disabled-text"
				disabled={saving || saveDisabled} aria-busy={saving} onclick={onSave}>{saving ? 'Saving…' : 'Save'}</button>
		{/if}
		{#if exitHref}
			<a href={exitHref} class="inline-flex min-h-10 items-center rounded-md border border-ui-border-default px-3 text-sm font-semibold text-ui-text-link hover:bg-ui-interactive-hover">{exitLabel}</a>
		{:else if onExit}
			<button type="button" class="min-h-9 cursor-pointer rounded-md px-2.5 text-sm font-semibold text-ui-text-secondary hover:bg-ui-interactive-hover sm:px-3" onclick={onExit}>{exitLabel}</button>
		{/if}
	</div>
</header>
