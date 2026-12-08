<script lang="ts">
	import { enhance } from '$app/forms';
	import { catalogAction } from './catalog';

	let { id, active, label, query }: { id: string; active: boolean; label: string; query: URLSearchParams } = $props();
	let submitting = $state(false);
</script>

<form method="POST" action={catalogAction('setStatus', query)} use:enhance={() => {
	submitting = true;
	return async ({ update }) => {
		try { await update(); }
		finally { submitting = false; }
	};
}}>
	<input type="hidden" name="id" value={id} />
	<input type="hidden" name="active" value={String(!active)} />
	<button type="submit" disabled={submitting} aria-label={`${active ? 'Deactivate' : 'Activate'} ${label}`}
		class="min-h-10 cursor-pointer rounded-lg border border-ui-border-default px-3 font-semibold hover:bg-ui-interactive-hover disabled:opacity-50">
		{active ? 'Deactivate' : 'Activate'}
	</button>
</form>
