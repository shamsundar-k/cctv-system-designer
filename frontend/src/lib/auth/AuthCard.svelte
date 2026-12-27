<script lang="ts">
	import type { Snippet } from 'svelte';

	let { title, children }: { title: string; children: Snippet } = $props();
</script>

<svelte:head><title>{title} — CCTV Designer</title></svelte:head>

<header class="site-header">
	<a class="brand" href="/" aria-label="CCTV Designer home">
		<span class="brand-mark" aria-hidden="true"></span>
		<span>CCTV <strong>Designer</strong></span>
	</a>
</header>

<main class="grid min-h-[calc(100svh-78px)] place-items-center px-5 py-7">
	<section
		class="w-[min(100%,510px)] rounded-2xl border border-ui-border-default bg-ui-bg-elevated p-[clamp(24px,6vw,46px)] text-ui-text-primary"
		aria-labelledby="auth-title"
	>
		<h1
			id="auth-title"
			class="mb-4 font-[Georgia,serif] text-[clamp(2rem,6vw,2.75rem)] leading-[1.1] tracking-[-0.04em]"
		>
			{title}
		</h1>
		{@render children()}
	</section>
</main>
