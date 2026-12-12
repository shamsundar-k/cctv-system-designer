<script lang="ts">
	import { PUBLIC_MAP_STYLE_URL } from '$app/env/public';
	import ProjectForm from '#lib/projects/ProjectForm.svelte';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<svelte:head><title>New project — CCTV Designer</title></svelte:head>

<main class="mx-auto w-full max-w-[1180px] px-4 py-8 sm:px-6 sm:py-11">
	<section class="max-w-3xl rounded-xl border border-ui-border-default bg-ui-bg-elevated p-4 sm:p-6">
		<h1 class="mb-5 font-serif text-3xl font-bold">New project</h1>
		<ProjectForm style={PUBLIC_MAP_STYLE_URL} values={form?.values} errors={form?.errors}
			message={form?.message} cancelHref="/dashboard" />
	</section>
</main>
