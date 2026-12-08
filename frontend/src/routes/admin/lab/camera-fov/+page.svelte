<script lang="ts">
	import CameraFovLab from '#lib/labs/camera-fov/CameraFovLab.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Camera FOV lab — CCTV Designer</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<CameraFovLab lenses={data.lenses} catalogUnavailable={data.catalogUnavailable} />
