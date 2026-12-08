<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';

	let { editing, name, message, action, back }: {
		editing: boolean; name: string; message?: string; action: string; back: string;
	} = $props();
	let dialog: HTMLDialogElement;
	let input: HTMLInputElement;
	let submitting = $state(false);

	onMount(() => {
		dialog.close();
		dialog.showModal();
		input.focus();
	});
</script>

<dialog open bind:this={dialog} aria-labelledby="make-dialog-title" oncancel={(event) => {
	event.preventDefault();
	void goto(back);
}}>
	<h2 id="make-dialog-title" class="text-xl font-bold">{editing ? 'Edit make' : 'Add make'}</h2>
	<form method="POST" {action} class="mt-4 grid gap-3" use:enhance={() => {
		submitting = true;
		return async ({ update, result }) => {
			try {
				await update({ reset: false });
				if (result.type === 'failure') input.focus();
			} finally {
				submitting = false;
			}
		};
	}}>
		<label for="make-name" class="text-sm font-semibold">Make name</label>
		<input bind:this={input} id="make-name" name="make_name" value={name} maxlength="150" required
			aria-invalid={!!message} aria-describedby={message ? 'make-error' : undefined}
			class="min-h-[42px] rounded-lg border border-ui-border-default bg-ui-bg-surface px-3" />
		{#if message}<p id="make-error" role="alert" class="text-sm text-ui-error">{message}</p>{/if}
		<div class="flex flex-wrap justify-end gap-3">
			<a href={back} class="rounded-lg border border-ui-border-default px-4 py-2 font-semibold">Cancel</a>
			<button disabled={submitting} class="cursor-pointer rounded-lg bg-ui-accent px-4 py-2 font-bold text-ui-on-accent disabled:opacity-50">
				{submitting ? 'Saving…' : editing ? 'Save changes' : 'Add make'}
			</button>
		</div>
	</form>
</dialog>

<style>
	dialog { margin: auto; width: min(440px, calc(100% - 32px)); border: 1px solid var(--color-border-default); border-radius: 16px; background: var(--color-bg-elevated); color: var(--color-text-primary); padding: 24px; }
	dialog::backdrop { background: var(--color-overlay); }
</style>
