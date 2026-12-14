<script lang="ts">
	import { PUBLIC_MAP_STYLE_URL } from '$app/env/public';
	import ProjectMapStyleLab from '#lib/labs/project-map-style/ProjectMapStyleLab.svelte';
</script>

<svelte:head>
	<title>Project map style lab — CCTV Designer</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<header class="mb-4 flex items-center justify-between gap-3">
	<h1 class="text-lg font-bold">Project map style</h1>
	<a href="/admin/lab" class="py-1 text-sm font-semibold text-ui-text-link">← Labs</a>
</header>
<ProjectMapStyleLab style={PUBLIC_MAP_STYLE_URL} />
