<script lang="ts">
	import { onMount } from 'svelte';
	import type { ProjectCameraModel } from './project-design.ts';

	let { models, onPick, onCancel }: {
		models: ProjectCameraModel[];
		onPick: (model: ProjectCameraModel) => void;
		onCancel: () => void;
	} = $props();
	let dialog: HTMLDialogElement;
	let searchInput: HTMLInputElement;
	let query = $state('');
	const matching = $derived(models.filter(model => model.label.toLowerCase().includes(query.trim().toLowerCase())));

	onMount(() => {
		const opened = dialog;
		opened.showModal();
		searchInput.focus();
		return () => { if (opened.open) opened.close(); };
	});
</script>

<dialog bind:this={dialog} aria-labelledby="camera-model-picker-title"
	class="m-auto max-h-[min(36rem,calc(100dvh-2rem))] w-[min(30rem,calc(100%-2rem))] min-h-0 flex-col overflow-hidden rounded-lg border border-ui-border-default bg-ui-bg-elevated text-ui-text-primary shadow-xl open:flex backdrop:bg-ui-overlay"
	oncancel={(event) => { event.preventDefault(); onCancel(); }}>
	<header class="flex shrink-0 items-center justify-between gap-3 border-b border-ui-border-subtle px-4 py-3">
		<h2 id="camera-model-picker-title" class="text-base font-bold">Select camera model</h2>
		<button type="button" class="grid size-8 shrink-0 cursor-pointer place-items-center rounded-md text-xl leading-none text-ui-text-secondary hover:bg-ui-interactive-hover"
			aria-label="Close camera model selection" onclick={onCancel}><span aria-hidden="true">×</span></button>
	</header>
	<div class="shrink-0 px-4 py-3">
		<label for="camera-model-search" class="sr-only">Search camera catalog</label>
		<input id="camera-model-search" bind:this={searchInput} type="search" bind:value={query} placeholder="Search camera catalog"
			class="w-full rounded-md border border-ui-border-default bg-ui-bg-surface px-3 py-2 text-sm" />
	</div>
	<div class="min-h-0 overflow-y-auto overscroll-contain px-4 pb-4">
		{#if matching.length}
			<ul aria-label="Available camera models" class="grid gap-1.5">
				{#each matching as model (model.id)}
					<li>
						<button type="button" class="flex w-full cursor-pointer items-center gap-3 rounded-md border border-ui-border-default px-3 py-2.5 text-left hover:border-ui-selected-border hover:bg-ui-interactive-hover"
							onclick={() => onPick(model)}>
							<span aria-hidden="true" class="grid size-9 shrink-0 place-items-center rounded-md bg-ui-bg-subtle text-ui-text-link">
								<svg class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h12v9H3z M15 8l5-3v9l-5-3 M6 14l-3 4" /></svg>
							</span>
							<span class="grid min-w-0 flex-1 gap-1">
								<span class="break-words text-sm font-semibold">{model.label}</span>
								<span class="text-xs tabular-nums text-ui-text-secondary">{model.resolutionWidth} × {model.resolutionHeight} · {model.minFocal}{model.minFocal === model.maxFocal ? '' : `–${model.maxFocal}`} mm</span>
							</span>
						</button>
					</li>
				{/each}
			</ul>
		{:else}
			<p role="status" class="py-3 text-sm text-ui-text-secondary">{models.length ? 'No camera models match your search.' : 'No active camera models have valid optical specifications. Ask an administrator to add a suitable model to the catalog.'}</p>
		{/if}
	</div>
	<footer class="flex shrink-0 justify-end border-t border-ui-border-subtle px-4 py-2.5">
		<button type="button" class="min-h-9 cursor-pointer rounded-md border border-ui-border-default px-3 text-sm font-semibold hover:bg-ui-interactive-hover" onclick={onCancel}>Cancel</button>
	</footer>
</dialog>
