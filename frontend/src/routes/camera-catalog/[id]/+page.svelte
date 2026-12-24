<script lang="ts">
	import { page } from '$app/state';
	import CameraDetailsPage from '#lib/cameras/CameraDetailsPage.svelte';
	import { catalogHref, catalogQuery } from '#lib/cameras/catalog.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><meta name="description" content={`Camera specifications and optics for ${data.model.make_name} ${data.model.model}.`} /></svelte:head>

<CameraDetailsPage model={data.model} back={catalogHref('/camera-catalog', catalogQuery(page.url.searchParams))}>
	{#snippet actions()}
		{#if data.canSimulate}
			<a class="rounded-lg bg-ui-accent px-5 py-3 font-bold text-ui-on-accent" href={`/tools/3d-fov?camera=${data.model.id}`}>Simulate in 3D →</a>
		{:else}
			<a class="text-ui-text-link underline" href="/tools/3d-fov">Lens data unavailable. Try the sample lens</a>
		{/if}
	{/snippet}
</CameraDetailsPage>
