<script lang="ts">
	let { name, message, onConfirm, onCancel, cancelHref }: {
		name: string;
		message?: string;
		onConfirm?: () => void;
		onCancel?: () => void;
		cancelHref?: string;
	} = $props();

	function submit(event: SubmitEvent) {
		if (!onConfirm) return;
		event.preventDefault();
		onConfirm();
	}
</script>

<form method="POST" onsubmit={submit} class="grid gap-5">
	<p class="wrap-anywhere text-ui-text-secondary">Permanently delete <strong>{name}</strong>? This cannot be undone.</p>
	{#if message}
		<p role="alert" class="text-sm text-ui-error">{message}</p>
	{/if}
	<div class="flex flex-wrap items-center gap-4">
		{#if cancelHref}
			<a href={cancelHref} class="inline-flex min-h-[44px] items-center px-2 font-semibold text-ui-text-link hover:underline">Cancel</a>
		{:else if onCancel}
			<button type="button" onclick={onCancel} class="min-h-[44px] px-2 font-semibold text-ui-text-link hover:underline">Cancel</button>
		{/if}
		<button type="submit" class="min-h-[44px] rounded-lg border border-ui-error bg-ui-error-bg px-4 font-semibold text-ui-error hover:bg-ui-interactive-hover">
			Delete project
		</button>
	</div>
</form>
