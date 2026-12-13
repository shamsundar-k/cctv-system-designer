<script lang="ts">
	import AuthCard from '#lib/auth/AuthCard.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<AuthCard title="Change your password">
	{#if data.canChangePassword}
		<p>Enter the temporary password your administrator gave you and choose a new password.</p>
		<form method="POST">
			{#if form?.message}<p role="alert">{form.message}</p>{/if}
			<label for="temporaryPassword">Temporary password</label>
			<input id="temporaryPassword" name="temporaryPassword" type="password" autocomplete="current-password" required />
			<label for="password">New password</label>
			<input id="password" name="password" type="password" autocomplete="new-password" minlength="8" maxlength="128" required />
			<label for="confirmPassword">Confirm new password</label>
			<input id="confirmPassword" name="confirmPassword" type="password" autocomplete="new-password" minlength="8" maxlength="128" required />
			<button type="submit">Save new password</button>
		</form>
	{:else}
		<p>Sign in with your temporary password to start. If you already used it or it has expired, contact your administrator for a replacement.</p>
		<p><a href="/login">Back to sign in</a></p>
	{/if}
</AuthCard>
