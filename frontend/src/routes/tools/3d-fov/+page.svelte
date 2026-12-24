<script lang="ts">
	import Simulator from '#lib/labs/camera-fov/CameraFovLab.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>3D FOV Simulator — CCTV Designer</title>
	<meta name="description" content="Explore a camera’s field of view, coverage footprint and estimated DORI distances in 3D." />
</svelte:head>

<main class="flex min-h-dvh flex-col">
	{#key data.cameraId}
		<Simulator publicTool lenses={data.lenses} catalogUnavailable={data.catalogUnavailable}
			cameraId={data.cameraId} unavailable={data.unavailable} />
	{/key}
</main>
