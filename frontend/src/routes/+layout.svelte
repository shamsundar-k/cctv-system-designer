<script lang="ts">
	import favicon from '#lib/assets/cctv-favicon.svg';
	import '../app.css';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<meta name="theme-color" content="#1a3c2c" />
</svelte:head>

{@render children()}
