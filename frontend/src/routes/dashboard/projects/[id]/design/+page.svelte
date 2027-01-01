<script lang="ts">
	import { PUBLIC_MAP_STYLE_URL } from '$app/env/public';
	import ProjectDesignWorkspace from '#lib/projects/ProjectDesignWorkspace.svelte';
	import { projectMapStyleUrl } from '#lib/projects/project-map-style.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const style = $derived(projectMapStyleUrl(PUBLIC_MAP_STYLE_URL, data.project.mapStyle));
</script>

<svelte:head><title>Project designer · {data.project.name} — CCTV Designer</title></svelte:head>

{#key `${data.project.id}:${style}`}
	<ProjectDesignWorkspace project={data.project} {style} design={data.design} />
{/key}
