<script lang="ts">
	import { Toaster } from 'melt/builders';
	import { untrack } from 'svelte';

	type Notice = { tone: 'success' | 'error'; title: string; description: string };
	let { notice }: { notice: Notice | null } = $props();
	const toaster = new Toaster<Notice>({ closeDelay: 6000 });

	$effect(() => {
		const current = notice;
		if (!current) return;
		const toast = untrack(() => toaster.addToast({ data: current }));
		return () => toaster.removeToast(toast.id);
	});
</script>

<div {...toaster.root} class="toast-stack">
	{#each toaster.toasts as toast (toast.id)}
		<div {...toast.content} class="toast" class:error={toast.data.tone === 'error'}>
			<span class="marker" aria-hidden="true">{toast.data.tone === 'success' ? '✓' : '!'}</span>
			<div class="copy">
				<p {...toast.title} class="title">{toast.data.title}</p>
				<p {...toast.description} class="description">{toast.data.description}</p>
			</div>
			<button {...toast.close} type="button" aria-label="Dismiss notification">×</button>
		</div>
	{/each}
</div>

<style>
	.toast-stack {
		position: fixed;
		inset: auto max(16px, env(safe-area-inset-right)) max(16px, env(safe-area-inset-bottom)) auto;
		width: min(360px, calc(100vw - 32px));
		max-height: calc(100dvh - 32px);
		margin: 0;
		padding: 0;
		border: 0;
		background: transparent;
		color: var(--color-text-primary);
	}
	.toast-stack:popover-open { display: grid; gap: 8px; }
	.toast {
		--notice-accent: var(--color-success);
		--notice-highlight: var(--color-success-bg);
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: start;
		gap: 10px;
		padding: 12px;
		border: 1px solid var(--color-border-default);
		border-inline-start: 3px solid var(--notice-accent);
		border-radius: 12px;
		background: var(--color-bg-elevated);
		box-shadow: 0 12px 30px rgb(0 0 0 / .16);
	}
	.toast.error {
		--notice-accent: var(--color-error);
		--notice-highlight: var(--color-error-bg);
	}
	.marker { display: grid; width: 28px; height: 28px; place-items: center; border-radius: 50%; background: var(--notice-highlight); font-weight: 800; }
	.copy { padding-block: 2px; overflow-wrap: anywhere; }
	.title, .description { margin: 0; }
	.title { font-size: .9rem; font-weight: 750; }
	.description { margin-top: 3px; color: var(--color-text-secondary); font-size: .84rem; }
	button { width: 32px; height: 32px; border: 0; border-radius: 7px; background: transparent; color: var(--color-text-secondary); font-size: 1.25rem; line-height: 1; cursor: pointer; }
	button:hover { background: var(--color-interactive-hover); }
	button:focus-visible { outline: 2px solid var(--color-border-focus); outline-offset: 2px; }
</style>
