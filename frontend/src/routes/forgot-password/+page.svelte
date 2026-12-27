<script lang="ts">
	import AuthCard from '#lib/auth/AuthCard.svelte';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<AuthCard title="Forgot password">
	{#if form?.submitted}
		<p class="leading-[1.55] text-ui-text-secondary" role="status">If your account is eligible for a reset, your request is ready for review. Contact your administrator for help resetting your password.</p>
	{:else}
		<p class="leading-[1.55] text-ui-text-secondary">Request a password reset, then contact your administrator.</p>
		<form class="mt-6 grid gap-3" method="POST">
			{#if form?.message}<p class="leading-[1.55] text-ui-error" role="alert">{form.message}</p>{/if}
			<label class="font-bold" for="identifier">Username or email</label>
			<input
				class="min-h-[46px] w-full rounded-lg border border-ui-border-default bg-ui-bg-surface px-3 py-2.5 text-ui-text-primary"
				id="identifier"
				name="identifier"
				autocomplete="username"
				maxlength="255"
				required
			/>
			<button class="mt-2 min-h-[46px] cursor-pointer rounded-lg border-0 bg-ui-accent px-4 py-2.5 font-[750] text-ui-on-accent" type="submit">Request password reset</button>
		</form>
	{/if}
	<p class="mt-4 leading-[1.55] text-ui-text-secondary"><a class="font-bold text-ui-text-link underline" href="/login">Back to sign in</a></p>
</AuthCard>
