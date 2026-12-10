<script lang="ts">
	import ProjectDashboard from '#lib/projects/ProjectDashboard.svelte';
</script>

<svelte:head><title>My projects — CCTV Designer</title></svelte:head>

<main class="mx-auto w-full max-w-[1180px] px-4 py-8 sm:px-6 sm:py-11">
	<ProjectDashboard catalogHref="/dashboard/camera-catalog" />
</main>
