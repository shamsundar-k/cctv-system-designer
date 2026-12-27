<script lang="ts">
	import AuthCard from '#lib/auth/AuthCard.svelte';
</script>

<AuthCard title="Registration pending">
	<p class="leading-[1.55] text-ui-text-secondary">Your registration was submitted. An administrator needs to approve your account before you can sign in.</p>
	<p class="mt-4 leading-[1.55] text-ui-text-secondary"><a class="font-bold text-ui-text-link underline" href="/login">Back to sign in</a></p>
</AuthCard>
