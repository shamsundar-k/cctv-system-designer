<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import CameraFovLab from '#lib/labs/camera-fov/CameraFovLab.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let refreshedCatalog = false;

	$effect(() => {
		// Tabs left open through an update can still hold catalog records without resolution fields.
		if (!refreshedCatalog && data.lenses.some(lens => lens.resolutionWidth === undefined)) {
			refreshedCatalog = true;
			void invalidateAll().catch(error => console.error('Unable to refresh the FOV camera catalog', error));
		}
	});
</script>

<svelte:head>
	<title>Camera FOV lab — CCTV Designer</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<CameraFovLab lenses={data.lenses} catalogUnavailable={data.catalogUnavailable} />
