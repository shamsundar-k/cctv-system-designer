<script lang="ts">
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{data.lab.title} — CCTV Designer</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<a class="back-link" href="/admin/lab">← All development labs</a>

<section class="lab-heading">
	<div>
		<p class="eyebrow">Experimental workspace</p>
		<h1>{data.lab.title}</h1>
		<p>{data.lab.description}</p>
	</div>
	<span>Not started</span>
</section>

<div class="empty-workbench">
	<strong>This lab is ready for development.</strong>
	<p>Add experimental work here without affecting the production workflow.</p>
</div>

<style>
	.back-link { display: inline-block; margin-bottom: 26px; color: var(--color-text-link); font-size: .86rem; font-weight: 750; }
	.lab-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; margin-bottom: 28px; }
	.eyebrow { margin: 0 0 8px; color: var(--color-text-link); font-size: .76rem; font-weight: 800; letter-spacing: .18em; text-transform: uppercase; }
	h1 { margin: 0; font-family: Georgia, serif; font-size: clamp(2.5rem, 5vw, 4rem); letter-spacing: -.045em; }
	.lab-heading div > p:last-child { max-width: 680px; margin: 10px 0 0; color: var(--color-text-secondary); line-height: 1.5; }
	.lab-heading > span { padding: 6px 10px; border: 1px solid var(--color-border-default); border-radius: 999px; color: var(--color-text-secondary); font-size: .7rem; font-weight: 800; white-space: nowrap; }
	.empty-workbench { min-height: 220px; padding: 28px; border: 1px dashed var(--color-border-default); border-radius: 16px; background: var(--color-bg-elevated); }
	.empty-workbench p { margin: 8px 0 0; color: var(--color-text-secondary); }
	@media (max-width: 600px) { .lab-heading { align-items: flex-start; flex-direction: column; } }
</style>
