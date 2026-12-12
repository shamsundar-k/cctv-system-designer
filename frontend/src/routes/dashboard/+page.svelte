<script lang="ts">
	import ProjectDashboard from '#lib/projects/ProjectDashboard.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>My projects — CCTV Designer</title></svelte:head>

<main class="mx-auto w-full max-w-[1180px] px-4 py-8 sm:px-6 sm:py-11">
	<ProjectDashboard projects={data.projects} unavailable={data.projectsUnavailable}
		createHref="/dashboard/projects/new" catalogHref="/dashboard/camera-catalog" />
</main>
