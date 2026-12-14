<script lang="ts">
	import { PUBLIC_MAP_STYLE_URL } from '$app/env/public';
	import { page } from '$app/state';
	import ToastNotice from '#lib/feedback/ToastNotice.svelte';
	import Map from '#lib/maps/Map.svelte';
	import { projectMapStyleUrl } from '#lib/projects/project-map-style.ts';
	import { PROJECT_MAP_ZOOM } from '#lib/projects/project.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const project = $derived(data.project);
	const style = $derived(projectMapStyleUrl(PUBLIC_MAP_STYLE_URL, project.mapStyle));
	const saved = $derived(page.url.searchParams.get('saved'));
	const notice = $derived(saved === 'created' ? { title: 'Project created.' }
		: saved === 'updated' ? { title: 'Project settings saved.' } : undefined);
</script>

<svelte:head><title>{project.name} — CCTV Designer</title></svelte:head>
<ToastNotice {notice} />

<main class="mx-auto w-full max-w-[1180px] px-4 py-8 sm:px-6 sm:py-11">
	<a href="/dashboard" class="mb-3 inline-flex min-h-[44px] items-center font-semibold text-ui-text-link hover:underline">← My projects</a>
	<h1 class="font-serif text-3xl font-bold wrap-anywhere">{project.name}</h1>
	{#if project.description}
		<p class="mt-2 whitespace-pre-wrap wrap-anywhere text-ui-text-secondary">{project.description}</p>
	{/if}
	<p class="my-4 text-sm text-ui-text-secondary">
		Latitude {project.latitude}, longitude {project.longitude}
	</p>
	<div class="mb-4 flex flex-wrap gap-4">
		<a href={`/dashboard/projects/${project.id}/design`} class="inline-flex min-h-[44px] items-center rounded-lg bg-ui-primary px-4 font-semibold text-ui-on-primary hover:bg-ui-primary-hover">Open camera layout</a>
		<a href={`/dashboard/projects/${project.id}/edit`} class="inline-flex min-h-[44px] items-center font-semibold text-ui-text-link hover:underline">Project settings</a>
		<a href={`/dashboard/projects/${project.id}/delete`} class="inline-flex min-h-[44px] items-center font-semibold text-ui-error hover:underline">Delete project</a>
	</div>
	{#if style}
		{#key `${project.id}:${style}`}
			<div class="overflow-hidden rounded-lg border border-ui-border-default">
				<Map {style} center={[project.longitude, project.latitude]} zoom={PROJECT_MAP_ZOOM} />
			</div>
		{/key}
	{:else}
		<p class="text-sm text-ui-text-secondary">The configured map style is unavailable.</p>
	{/if}
</main>
