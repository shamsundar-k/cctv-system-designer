<script lang="ts">
	import { tick } from 'svelte';
	import type { DashboardProject } from './project.ts';

	let { projects, unavailable, retry, retryHref, createHref, projectHref }: {
		projects: readonly DashboardProject[];
		unavailable: boolean;
		retry: () => void | Promise<void>;
		retryHref?: string;
		createHref: string;
		projectHref: (id: string) => string;
	} = $props();

	let query = $state('');
	let sort = $state<'newest' | 'name'>('newest');
	let searchInput = $state<HTMLInputElement>();
	let firstProjectLink = $state<HTMLAnchorElement>();
	let retrying = $state(false);
	let retryFailed = $state(false);
	const searchTerm = $derived(query.trim().toLowerCase());
	const nameOrder = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
	const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' });
	const visibleProjects = $derived(projects.filter(({ name, description }) =>
		name.toLowerCase().includes(searchTerm) || description.toLowerCase().includes(searchTerm)
	).sort((left, right) => sort === 'name'
		? nameOrder.compare(left.name, right.name)
		: right.createdAt.localeCompare(left.createdAt)));

	const primaryAction = 'inline-flex min-h-[44px] items-center justify-center rounded-lg bg-ui-primary px-4 font-bold text-ui-on-primary hover:bg-ui-primary-hover';
	const secondaryAction = 'min-h-[44px] cursor-pointer rounded-lg border border-ui-border-default bg-ui-bg-elevated px-4 text-sm font-semibold hover:bg-ui-interactive-hover';
	const control = 'min-h-[44px] w-full rounded-lg border border-ui-border-default bg-ui-bg-surface px-3 text-base font-normal text-ui-text-primary';

	function clearSearch() {
		query = '';
		searchInput?.focus();
	}

	async function retryProjects(event: SubmitEvent) {
		event.preventDefault();
		if (retrying) return;

		retrying = true;
		retryFailed = false;
		try {
			await retry();
			await tick();
			retryFailed = unavailable;
			if (!unavailable && document.activeElement === document.body) {
				(searchInput ?? firstProjectLink)?.focus();
			}
		} catch {
			retryFailed = true;
		} finally {
			retrying = false;
		}
	}
</script>

<section aria-labelledby="workspace-heading">
	<header class="mb-6 flex flex-wrap items-end justify-between gap-4">
		<h1 id="workspace-heading" class="font-serif text-3xl font-bold tracking-tight">My projects</h1>
		{#if unavailable || projects.length}
			<a href={createHref} class={primaryAction}>New project</a>
		{/if}
	</header>

	{#if unavailable}
		<div class="rounded-xl border border-ui-border-default bg-ui-bg-elevated p-5 sm:p-6">
			<div role="alert">
				<h2 class="font-bold text-ui-error">Projects could not be loaded</h2>
			</div>
			<p role="status" class="mt-1 text-sm text-ui-text-secondary">
				{retrying ? 'Loading your projects…' : retryFailed ? 'Your projects are still unavailable. You can try again.' : 'Try loading your projects again.'}
			</p>
			<form method="GET" action={retryHref} class="mt-4" onsubmit={retryProjects}>
				<button type="submit" class={secondaryAction} aria-disabled={retrying}>Retry</button>
			</form>
		</div>
	{:else if projects.length === 0}
		<div class="rounded-xl border border-ui-border-default bg-ui-bg-elevated p-5 sm:p-6">
			<h2 class="font-bold">No projects yet</h2>
			<p class="mt-1 text-sm text-ui-text-secondary">Start by naming your project and choosing a site location.</p>
			<a bind:this={firstProjectLink} href={createHref} class={`mt-4 ${primaryAction}`}>Create your first project</a>
		</div>
	{:else}
		<div class="flex flex-wrap items-end gap-3 rounded-xl border border-ui-border-default bg-ui-bg-elevated p-4">
			<label class="grid min-w-0 flex-[2_1_16rem] gap-1.5 text-sm font-semibold">
				Search projects
				<input type="search" bind:this={searchInput} bind:value={query} placeholder="Name or description" class={control} />
			</label>
			<label class="grid min-w-0 flex-[1_1_12rem] gap-1.5 text-sm font-semibold">
				Sort by
				<select bind:value={sort} class={control}>
					<option value="newest">Newest created</option>
					<option value="name">Name A–Z</option>
				</select>
			</label>
		</div>

		<p role="status" aria-atomic="true" class="my-4 text-sm text-ui-text-secondary">
			{#if searchTerm}
				{visibleProjects.length} of {projects.length} projects
			{:else}
				{projects.length} {projects.length === 1 ? 'project' : 'projects'}
			{/if}
		</p>

		{#if visibleProjects.length}
			<ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
				{#each visibleProjects as project (project.id)}
					<li class="flex min-w-0 flex-col rounded-xl border border-ui-border-default bg-ui-bg-elevated px-5 pt-3 pb-4">
						<h2 class="font-bold wrap-anywhere">
							<a href={projectHref(project.id)} class="inline-flex min-h-[44px] items-center text-ui-text-link underline decoration-current/45 underline-offset-4 hover:decoration-current">{project.name}</a>
						</h2>
						{#if project.description}
							<p class="mb-4 line-clamp-3 whitespace-pre-wrap wrap-anywhere text-sm text-ui-text-secondary">{project.description}</p>
						{/if}
						<p class="mt-auto border-t border-ui-border-subtle pt-3 text-sm text-ui-text-secondary">
							Created <time datetime={project.createdAt}>{dateFormat.format(new Date(project.createdAt))}</time>
						</p>
					</li>
				{/each}
			</ul>
		{:else}
			<div class="rounded-xl border border-ui-border-default bg-ui-bg-elevated p-5 sm:p-6">
				<h2 class="font-bold">No projects match your search</h2>
				<p class="mt-1 text-sm text-ui-text-secondary">Try another project name or description.</p>
				<button type="button" class={`mt-4 ${secondaryAction}`} onclick={clearSearch}>Clear search</button>
			</div>
		{/if}
	{/if}
</section>
