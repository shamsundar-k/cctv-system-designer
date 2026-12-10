<script lang="ts">
	import { tick } from 'svelte';
	import Map from '#lib/labs/maps/Map.svelte';
	import ProjectForm from './ProjectForm.svelte';
	import { PROJECT_MAP_ZOOM, readProjectForm, type ProjectCenter, type ProjectFormErrors } from './project';

	let { style }: { style?: string } = $props();

	type Project = { id: number; name: string; description: string; center: ProjectCenter };

	let projects = $state<Project[]>([]);
	let selected = $state<Project | null>(null);
	let creating = $state(false);
	let errors = $state<ProjectFormErrors>({});
	let heading = $state<HTMLHeadingElement>();
	let status = $state('');

	async function focusHeading() {
		await tick();
		heading?.focus();
	}

	function startProject() {
		creating = true;
		errors = {};
		status = '';
		void focusHeading();
	}

	function showProjects() {
		creating = false;
		selected = null;
		void focusHeading();
	}

	function createProject(data: FormData) {
		const result = readProjectForm(data);
		errors = result.errors;
		if (!result.center || Object.keys(errors).length) return;

		const { name, description } = result.values;
		projects = [{ id: projects.length + 1, name, description, center: result.center }, ...projects];
		status = `Created ${name} in this lab.`;
		showProjects();
	}

	function openProject(project: Project) {
		status = '';
		selected = project;
		void focusHeading();
	}
</script>

<header class="mb-6">
	<a href="/admin/lab" class="text-sm font-semibold text-ui-text-link hover:underline">← Development labs</a>
	<p class="mt-3 text-sm text-ui-text-secondary">
		Project creation is simulated. Projects are held in memory and reset when you reload or leave the lab.
	</p>
	<p role="status" class="mt-2 text-sm font-semibold text-ui-success">{status}</p>
</header>

{#if creating}
	<section class="max-w-3xl rounded-xl border border-ui-border-default bg-ui-bg-elevated p-4 sm:p-6">
		<h1 tabindex="-1" bind:this={heading} class="mb-5 font-serif text-3xl font-bold">New project</h1>
		<ProjectForm {style} {errors} onCreate={createProject} onCancel={showProjects} />
	</section>
{:else if selected}
	<section class="max-w-3xl">
		<button type="button" onclick={showProjects} class="mb-3 min-h-[42px] font-semibold text-ui-text-link hover:underline">← My projects</button>
		<h1 tabindex="-1" bind:this={heading} class="font-serif text-3xl font-bold wrap-anywhere">{selected.name}</h1>
		{#if selected.description}
			<p class="mt-2 whitespace-pre-wrap wrap-anywhere text-ui-text-secondary">{selected.description}</p>
		{/if}
		<p class="my-4 text-sm text-ui-text-secondary">
			Latitude {selected.center.latitude}, longitude {selected.center.longitude}
		</p>
		{#if style}
			<div class="overflow-hidden rounded-lg border border-ui-border-default">
				<Map {style} center={[selected.center.longitude, selected.center.latitude]} zoom={PROJECT_MAP_ZOOM} />
			</div>
		{:else}
			<p class="text-sm text-ui-text-secondary">The configured map style is unavailable.</p>
		{/if}
	</section>
{:else}
	<section>
		<div class="mb-5 flex flex-wrap items-center justify-between gap-4">
			<h1 tabindex="-1" bind:this={heading} class="font-serif text-3xl font-bold">My projects</h1>
			<button type="button" onclick={startProject}
				class="min-h-[44px] rounded-lg bg-ui-primary px-4 font-semibold text-ui-on-primary hover:bg-ui-primary-hover">
				New project
			</button>
		</div>
		{#if projects.length}
			<ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
				{#each projects as project (project.id)}
					<li class="min-w-0 rounded-xl border border-ui-border-default bg-ui-bg-elevated p-5">
						<h2 class="font-bold wrap-anywhere">{project.name}</h2>
						{#if project.description}
							<p class="mt-1 line-clamp-3 whitespace-pre-wrap wrap-anywhere text-sm text-ui-text-secondary">{project.description}</p>
						{/if}
						<button type="button" onclick={() => openProject(project)} aria-label={`Open ${project.name}`}
							class="mt-2 min-h-[44px] font-semibold text-ui-text-link hover:underline">Open project →</button>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="rounded-xl border border-ui-border-default bg-ui-bg-elevated p-5 text-ui-text-secondary">No projects yet.</p>
		{/if}
	</section>
{/if}
