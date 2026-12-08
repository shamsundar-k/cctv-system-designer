<script lang="ts">
	let { user }: { user: Pick<App.User, 'username' | 'role'> } = $props();
</script>

<div class="flex min-w-0 items-center gap-3">
	<span class="min-w-0 text-sm wrap-anywhere text-ui-text-secondary">
		{user.username}{user.role === 'admin' ? ' · Admin' : ''}
	</span>
	<form method="POST" action="/dashboard?/logout" class="shrink-0">
		<button type="submit" class="min-h-[42px] cursor-pointer rounded-lg border border-ui-border-default px-3 text-sm font-bold whitespace-nowrap hover:bg-ui-interactive-hover">
			Log out
		</button>
	</form>
</div>
