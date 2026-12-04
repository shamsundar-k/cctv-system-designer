<script lang="ts">
	import LabMap from '#lib/labs/maps/Map.svelte';

	const martinStyle = 'http://192.168.56.102:3000/style/basic.json';
</script>

<svelte:head>
	<title>Maps lab — CCTV Designer</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<header class="mb-2 flex items-center justify-between gap-3 px-1">
	<h1 class="text-sm font-semibold">Maps</h1>
	<a class="py-1 text-sm font-semibold text-ui-text-link" href="/admin/lab" aria-label="Back to development labs">
		← Labs
	</a>
</header>

<div class="relative box-content min-h-[320px] flex-1 overflow-hidden rounded-lg border border-ui-border-default bg-ui-bg-elevated">
	<div class="absolute inset-0">
		<LabMap style={martinStyle} center={[78, 13]} zoom={6} />
	</div>
</div>
