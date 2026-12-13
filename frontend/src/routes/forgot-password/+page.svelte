<script lang="ts">
	import AuthCard from '#lib/auth/AuthCard.svelte';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<AuthCard title="Forgot password">
	{#if form?.submitted}
		<p role="status">If your account is eligible for a reset, your request is ready for review. Contact your administrator for help resetting your password.</p>
	{:else}
		<p>Request a password reset, then contact your administrator.</p>
		<form method="POST">
			{#if form?.message}<p role="alert">{form.message}</p>{/if}
			<label for="identifier">Username or email</label>
			<input id="identifier" name="identifier" autocomplete="username" maxlength="255" required />
			<button type="submit">Request password reset</button>
		</form>
	{/if}
	<p><a href="/login">Back to sign in</a></p>
</AuthCard>
