<script lang="ts">
	let { projects = [], catalogHref, heading = 'h1' }: {
		projects?: readonly { name: string; site: string; status: string }[];
		catalogHref: string;
		heading?: 'h1' | 'h2';
	} = $props();
</script>

<section aria-labelledby="projects-heading">
	<header class="mb-6 flex flex-wrap items-end justify-between gap-4">
		<div>
			<svelte:element this={heading} id="projects-heading" class="font-serif text-3xl font-bold tracking-tight">My projects</svelte:element>
			<p class="mt-2 text-ui-text-secondary">Plan CCTV systems and select equipment for each site.</p>
		</div>
		<a class="inline-flex min-h-[42px] items-center rounded-lg border border-ui-border-default px-4 font-bold text-ui-text-link hover:bg-ui-interactive-hover" href={catalogHref}>
			Browse camera catalog
		</a>
	</header>

	{#if projects.length}
		<ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
			{#each projects as project (project.name)}
				<li class="min-w-0 rounded-xl border border-ui-border-default bg-ui-bg-elevated p-5">
					<p class="font-bold wrap-anywhere">{project.name}</p>
					<p class="mt-1 text-sm text-ui-text-secondary">{project.site}</p>
					<span class="mt-4 inline-block rounded-full bg-ui-bg-subtle px-3 py-1 text-sm text-ui-text-secondary">{project.status}</span>
				</li>
			{/each}
		</ul>
	{:else}
		<div class="rounded-xl border border-ui-border-default bg-ui-bg-elevated p-6">
			<p class="font-bold">No projects yet</p>
			<p class="mt-1 text-ui-text-secondary">Explore the camera catalog while you plan your first site.</p>
		</div>
	{/if}
</section>
