<script lang="ts">
	import type { ProjectSummary } from './project';

	let { projects = [], catalogHref, createHref, unavailable = false, heading = 'h1' }: {
		projects?: readonly (ProjectSummary | { name: string; site: string; status: string })[];
		catalogHref: string;
		createHref?: string;
		unavailable?: boolean;
		heading?: 'h1' | 'h2';
	} = $props();
</script>

<section aria-labelledby="projects-heading">
	<header class="mb-6 flex flex-wrap items-end justify-between gap-4">
		<div>
			<svelte:element this={heading} id="projects-heading" class="font-serif text-3xl font-bold tracking-tight">My projects</svelte:element>
			<p class="mt-2 text-ui-text-secondary">Plan CCTV systems and select equipment for each site.</p>
		</div>
		<div class="flex flex-wrap gap-3">
			{#if createHref}
				<a href={createHref} class="inline-flex min-h-[44px] items-center rounded-lg bg-ui-primary px-4 font-bold text-ui-on-primary hover:bg-ui-primary-hover">
					New project
				</a>
			{/if}
			<a class="inline-flex min-h-[42px] items-center rounded-lg border border-ui-border-default px-4 font-bold text-ui-text-link hover:bg-ui-interactive-hover" href={catalogHref}>
				Browse camera catalog
			</a>
		</div>
	</header>

	{#if unavailable}
		<p role="alert" class="rounded-xl border border-ui-border-default bg-ui-bg-elevated p-5 text-ui-error">
			Your projects could not be loaded. Reload the page to try again.
		</p>
	{:else if projects.length}
		<ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
			{#each projects as project ('id' in project ? project.id : project.name)}
				<li class="min-w-0 rounded-xl border border-ui-border-default bg-ui-bg-elevated p-5">
					<h2 class="font-bold wrap-anywhere">{project.name}</h2>
					{#if 'id' in project}
						{#if project.description}
							<p class="mt-1 line-clamp-3 whitespace-pre-wrap wrap-anywhere text-sm text-ui-text-secondary">{project.description}</p>
						{/if}
						<a href={`/dashboard/projects/${project.id}`} aria-label={`Open ${project.name}`}
							class="mt-2 inline-flex min-h-[44px] items-center font-semibold text-ui-text-link hover:underline">Open project →</a>
					{:else}
						<p class="mt-1 text-sm text-ui-text-secondary">{project.site}</p>
						<span class="mt-4 inline-block rounded-full bg-ui-bg-subtle px-3 py-1 text-sm text-ui-text-secondary">{project.status}</span>
					{/if}
				</li>
			{/each}
		</ul>
	{:else}
		<div class="rounded-xl border border-ui-border-default bg-ui-bg-elevated p-6">
			<p class="font-bold">No projects yet</p>
			<p class="mt-1 text-ui-text-secondary">
				{createHref ? 'Create a project to choose a site and save its location.' : 'Explore the camera catalog while you plan your first site.'}
			</p>
		</div>
	{/if}
</section>
