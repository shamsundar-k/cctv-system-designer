<script lang="ts">
	import { page } from '$app/state';
	import CameraCatalog from '#lib/cameras/CameraCatalog.svelte';
	import { base, sampleCatalog, sampleMakes } from '#lib/labs/camera-catalog/fixtures.ts';

	const models = $derived(sampleCatalog(page.url.searchParams));
</script>

<svelte:head><title>Camera catalog lab — CCTV Designer</title></svelte:head>

<a href="/admin/lab" class="font-bold text-ui-text-link">← Development labs</a>
<h1 class="mt-4 font-serif text-4xl font-bold">Camera catalog</h1>
<p class="mt-2 mb-5 text-ui-text-secondary">Search and open model details using sample specifications.</p>
<CameraCatalog {models} makes={sampleMakes} params={page.url.searchParams} {base} />
