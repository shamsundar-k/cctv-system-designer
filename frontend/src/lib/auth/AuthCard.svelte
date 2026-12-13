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

<main>
	<section aria-labelledby="auth-title">
		<h1 id="auth-title">{title}</h1>
		{@render children()}
	</section>
</main>

<style>
	main {
		display: grid;
		min-height: calc(100svh - 78px);
		place-items: center;
		padding: 28px 20px;
	}
	section {
		width: min(100%, 510px);
		padding: clamp(24px, 6vw, 46px);
		border: 1px solid var(--color-border-default);
		border-radius: 16px;
		background: var(--color-bg-elevated);
		color: var(--color-text-primary);
	}
	h1 {
		margin: 0 0 16px;
		font-family: Georgia, serif;
		font-size: clamp(2rem, 6vw, 2.75rem);
		letter-spacing: -.04em;
		line-height: 1.1;
	}
	section :global(p) { color: var(--color-text-secondary); line-height: 1.55; }
	section :global(form) { display: grid; gap: 12px; margin-top: 24px; }
	section :global(label) { font-weight: 700; }
	section :global(input) {
		width: 100%;
		min-height: 46px;
		padding: 10px 12px;
		border: 1px solid var(--color-border-default);
		border-radius: 8px;
		background: var(--color-bg-surface);
		color: var(--color-text-primary);
	}
	section :global(button) {
		min-height: 46px;
		margin-top: 8px;
		padding: 10px 16px;
		border: 0;
		border-radius: 8px;
		background: var(--color-accent);
		color: var(--color-on-accent);
		font-weight: 750;
		cursor: pointer;
	}
	section :global(a) { color: var(--color-text-link); font-weight: 700; text-decoration: underline; }
	section :global([role='alert']) { color: var(--color-error); }
</style>
