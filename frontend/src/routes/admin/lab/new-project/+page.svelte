<script lang="ts">
	import { PUBLIC_MAP_STYLE_URL } from '$app/env/public';
	import NewProjectLab from '#lib/labs/new-project/NewProjectLab.svelte';
</script>

<svelte:head>
	<title>Project management lab — CCTV Designer</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<NewProjectLab style={PUBLIC_MAP_STYLE_URL} />
