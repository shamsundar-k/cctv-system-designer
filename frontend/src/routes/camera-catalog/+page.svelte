<script lang="ts">
	import { page } from '$app/state';
	import CameraCatalog from '#lib/cameras/CameraCatalog.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>Camera catalog — CCTV Designer</title><meta name="description" content="Browse CCTV cameras by make and model, view lens specifications and explore field of view." /></svelte:head>

<h1 class="mb-5 font-serif text-4xl font-bold sm:text-5xl">Camera catalog</h1>
<CameraCatalog models={data.models} makes={data.makes} params={page.url.searchParams} base="/camera-catalog" />
