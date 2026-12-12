<script lang="ts">
	import { tick } from 'svelte';
	import Map from '#lib/maps/Map.svelte';
	import DeleteProjectForm from '#lib/projects/DeleteProjectForm.svelte';
	import ProjectForm from '#lib/projects/ProjectForm.svelte';
	import { PROJECT_MAP_ZOOM, projectFormValues, readProjectForm, type Project, type ProjectFormErrors } from '#lib/projects/project.ts';

	let { style }: { style?: string } = $props();

	let projects = $state<Project[]>([]);
	let selectedId = $state<string | null>(null);
	const selected = $derived(projects.find((project) => project.id === selectedId));
	let nextId = 1;
	let mode = $state<'view' | 'create' | 'edit' | 'delete'>('view');
	let errors = $state<ProjectFormErrors>({});
	let heading = $state<HTMLHeadingElement>();
	let status = $state('');

	async function focusHeading() {
		await tick();
		heading?.focus();
	}

	function changeMode(next: typeof mode) {
		mode = next;
		errors = {};
		status = '';
		void focusHeading();
	}

	function showProjects() {
		mode = 'view';
		selectedId = null;
		void focusHeading();
	}

	function viewProject() {
		mode = 'view';
		void focusHeading();
	}

	function saveProject(data: FormData) {
		const result = readProjectForm(data);
		errors = result.errors;
		if (!result.center || Object.keys(errors).length) return;

		const { name, description } = result.values;
		const fields = { name, description, ...result.center };
		if (mode === 'edit' && selectedId) {
			projects = projects.map((project) => project.id === selectedId ? { id: project.id, ...fields } : project);
			status = `Updated ${name} in this lab.`;
			viewProject();
		} else {
			projects = [{ id: String(nextId++), ...fields }, ...projects];
			status = `Created ${name} in this lab.`;
			showProjects();
		}
	}

	function deleteSelected() {
		if (!selected) return;
		status = `Deleted ${selected.name} in this lab.`;
		projects = projects.filter((project) => project.id !== selectedId);
		showProjects();
	}

	function openProject(project: Project) {
		status = '';
		selectedId = project.id;
		void focusHeading();
	}
</script>

<header class="mb-6">
	<a href="/admin/lab" class="text-sm font-semibold text-ui-text-link hover:underline">← Development labs</a>
	<p class="mt-3 text-sm text-ui-text-secondary">
		Project changes are simulated. Projects are held in memory and reset when you reload or leave the lab.
	</p>
	<p role="status" class="mt-2 text-sm font-semibold text-ui-success">{status}</p>
</header>

{#if mode === 'create'}
	<section class="max-w-3xl rounded-xl border border-ui-border-default bg-ui-bg-elevated p-4 sm:p-6">
		<h1 tabindex="-1" bind:this={heading} class="mb-5 font-serif text-3xl font-bold">New project</h1>
		<ProjectForm {style} {errors} onSave={saveProject} onCancel={showProjects} />
	</section>
{:else if mode === 'edit' && selected}
	<section class="max-w-3xl rounded-xl border border-ui-border-default bg-ui-bg-elevated p-4 sm:p-6">
		<h1 tabindex="-1" bind:this={heading} class="mb-5 font-serif text-3xl font-bold">Edit project</h1>
		<ProjectForm {style} {errors} values={projectFormValues(selected)} editing onSave={saveProject} onCancel={viewProject} />
	</section>
{:else if mode === 'delete' && selected}
	<section class="max-w-xl rounded-xl border border-ui-border-default bg-ui-bg-elevated p-4 sm:p-6">
		<h1 tabindex="-1" bind:this={heading} class="mb-5 font-serif text-3xl font-bold">Delete project</h1>
		<DeleteProjectForm name={selected.name} onConfirm={deleteSelected} onCancel={viewProject} />
	</section>
{:else if selected}
	<section class="max-w-3xl">
		<button type="button" onclick={showProjects} class="mb-3 min-h-[42px] font-semibold text-ui-text-link hover:underline">← My projects</button>
		<h1 tabindex="-1" bind:this={heading} class="font-serif text-3xl font-bold wrap-anywhere">{selected.name}</h1>
		{#if selected.description}
			<p class="mt-2 whitespace-pre-wrap wrap-anywhere text-ui-text-secondary">{selected.description}</p>
		{/if}
		<p class="my-4 text-sm text-ui-text-secondary">
			Latitude {selected.latitude}, longitude {selected.longitude}
		</p>
		<div class="mb-4 flex flex-wrap gap-4">
			<button type="button" onclick={() => changeMode('edit')} class="min-h-[44px] font-semibold text-ui-text-link hover:underline">Edit project</button>
			<button type="button" onclick={() => changeMode('delete')} class="min-h-[44px] font-semibold text-ui-error hover:underline">Delete project</button>
		</div>
		{#if style}
			<div class="overflow-hidden rounded-lg border border-ui-border-default">
				<Map {style} center={[selected.longitude, selected.latitude]} zoom={PROJECT_MAP_ZOOM} />
			</div>
		{:else}
			<p class="text-sm text-ui-text-secondary">The configured map style is unavailable.</p>
		{/if}
	</section>
{:else}
	<section>
		<div class="mb-5 flex flex-wrap items-center justify-between gap-4">
			<h1 tabindex="-1" bind:this={heading} class="font-serif text-3xl font-bold">My projects</h1>
			<button type="button" onclick={() => changeMode('create')}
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
