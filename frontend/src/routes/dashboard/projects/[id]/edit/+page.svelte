<script lang="ts">
	import { PUBLIC_MAP_STYLE_URL } from '$app/env/public';
	import ProjectForm from '#lib/projects/ProjectForm.svelte';
	import { projectFormValues } from '#lib/projects/project.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Project settings — CCTV Designer</title></svelte:head>

<main class="w-full px-4 py-8 sm:px-6 sm:py-11">
	<section class="rounded-xl border border-ui-border-default bg-ui-bg-elevated p-4 sm:p-6">
		<h1 class="mb-5 font-serif text-3xl font-bold">Project settings</h1>
		{#key data.project.id}
			<ProjectForm style={PUBLIC_MAP_STYLE_URL} values={form?.values ?? projectFormValues(data.project)}
				feedback={form} editing cancelHref={`/dashboard/projects/${data.project.id}`} />
		{/key}
	</section>
</main>
