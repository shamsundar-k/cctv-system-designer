<script lang="ts">
	import { invalidate } from '$app/navigation';
	import ProjectList from '#lib/projects/ProjectList.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	function projectHref(id: string) {
		return `/dashboard/projects/${id}`;
	}
</script>

<svelte:head><title>My projects — CCTV Designer</title></svelte:head>

<main class="mx-auto w-full max-w-[1180px] px-4 py-8 sm:px-6 sm:py-11">
	<ProjectList projects={data.projects} unavailable={data.projectsUnavailable}
		retry={() => invalidate('dashboard:projects')} retryHref="/dashboard"
		createHref="/dashboard/projects/new" {projectHref} />
</main>
