<script lang="ts">
	import { page } from '$app/state';
	import CameraDetailsPage from '#lib/cameras/CameraDetailsPage.svelte';
	import { catalogHref, catalogQuery } from '#lib/cameras/catalog.ts';
	import { base } from '#lib/labs/camera-catalog/fixtures.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<CameraDetailsPage model={data.model} back={catalogHref(base, catalogQuery(page.url.searchParams))} />
