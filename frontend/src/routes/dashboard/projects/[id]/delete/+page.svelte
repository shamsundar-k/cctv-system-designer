<script lang="ts">
	import DeleteProjectForm from '#lib/projects/DeleteProjectForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Delete project — CCTV Designer</title></svelte:head>

<main class="mx-auto w-full max-w-[1180px] px-4 py-8 sm:px-6 sm:py-11">
	<section class="max-w-xl rounded-xl border border-ui-border-default bg-ui-bg-elevated p-4 sm:p-6">
		<h1 class="mb-5 font-serif text-3xl font-bold">Delete project</h1>
		<DeleteProjectForm name={data.project.name} message={form?.message} cancelHref={`/dashboard/projects/${data.project.id}`} />
	</section>
</main>
