<script lang="ts">
	import { Toaster } from 'melt/builders';
	import { untrack } from 'svelte';

	type Notice = { title: string; tone?: 'error' };
	let { notice }: { notice?: Notice } = $props();
	const toaster = new Toaster<Notice>({ closeDelay: 6000 });

	$effect(() => {
		const data = notice;
		if (!data) return;
		const toast = untrack(() => toaster.addToast({
			data,
			type: data.tone === 'error' ? 'assertive' : 'polite'
		}));
		return () => toaster.removeToast(toast.id);
	});
</script>

<div {...toaster.root} class="toast-stack">
	{#each toaster.toasts as toast (toast.id)}
		<div {...toast.content} class="toast" class:error={toast.data.tone === 'error'}>
			<p {...toast.title}>{toast.data.title}</p>
			<button {...toast.close} type="button" aria-label="Dismiss notification">×</button>
		</div>
	{/each}
</div>

<style>
	.toast-stack {
		position: fixed;
		inset: auto max(16px, env(safe-area-inset-right)) max(16px, env(safe-area-inset-bottom)) auto;
		width: min(360px, calc(100vw - 32px));
		margin: 0;
		padding: 0;
		border: 0;
		background: transparent;
		color: var(--color-text-primary);
	}
	.toast {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 12px;
		border: 1px solid var(--color-border-default);
		border-inline-start: 3px solid var(--color-success);
		border-radius: 12px;
		background: var(--color-bg-elevated);
	}
	.toast.error { border-inline-start-color: var(--color-error); }
	p { margin: 0; font-weight: 750; }
	button { width: 32px; height: 32px; border-radius: 7px; color: var(--color-text-secondary); font-size: 1.25rem; cursor: pointer; }
	button:hover { background: var(--color-interactive-hover); }
</style>
