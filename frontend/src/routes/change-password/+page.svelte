<script lang="ts">
	import AuthCard from '#lib/auth/AuthCard.svelte';
	import PasswordInput from '#lib/auth/PasswordInput.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<AuthCard title="Change your password">
	{#if data.canChangePassword}
		<p class="leading-[1.55] text-ui-text-secondary">Enter the temporary password your administrator gave you and choose a new password.</p>
		<form class="mt-6 grid gap-3" method="POST">
			{#if form?.message}<p class="leading-[1.55] text-ui-error" role="alert">{form.message}</p>{/if}
			<label class="font-bold" for="temporaryPassword">Temporary password</label>
			<PasswordInput id="temporaryPassword" name="temporaryPassword" autocomplete="current-password" />
			<label class="font-bold" for="password">New password</label>
			<PasswordInput id="password" name="password" autocomplete="new-password" minlength={8} maxlength={128} />
			<label class="font-bold" for="confirmPassword">Confirm new password</label>
			<PasswordInput id="confirmPassword" name="confirmPassword" autocomplete="new-password" minlength={8} maxlength={128} />
			<button class="mt-2 min-h-[46px] cursor-pointer rounded-lg border-0 bg-ui-accent px-4 py-2.5 font-[750] text-ui-on-accent" type="submit">Save new password</button>
		</form>
	{:else}
		<p class="leading-[1.55] text-ui-text-secondary">Sign in with your temporary password to start. If you already used it or it has expired, contact your administrator for a replacement.</p>
		<p class="mt-4 leading-[1.55] text-ui-text-secondary"><a class="font-bold text-ui-text-link underline" href="/login">Back to sign in</a></p>
	{/if}
</AuthCard>
