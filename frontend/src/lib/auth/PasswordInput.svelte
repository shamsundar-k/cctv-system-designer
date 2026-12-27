<script lang="ts">
	let {
		id = 'password',
		name = 'password',
		autocomplete = 'current-password',
		required = true
	}: {
		id?: string;
		name?: string;
		autocomplete?: 'current-password' | 'new-password' | 'off';
		required?: boolean;
	} = $props();

	let showPassword = $state(false);
</script>

<div class="relative">
	<input
		class="h-[54px] w-full rounded-[10px] border border-ui-border-default bg-ui-bg-elevated pl-4 pr-[54px] text-ui-text-primary outline-none transition-[border-color,box-shadow] duration-[160ms] focus:border-ui-border-focus focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-border-focus)_18%,transparent)]"
		{id}
		{name}
		type={showPassword ? 'text' : 'password'}
		{autocomplete}
		{required}
	/>
	<button
		type="button"
		class="absolute top-1/2 right-[7px] grid h-[42px] w-[42px] -translate-y-1/2 cursor-pointer place-items-center rounded-lg border-0 bg-transparent text-ui-text-muted hover:bg-ui-interactive-hover hover:text-ui-text-primary"
		onclick={() => (showPassword = !showPassword)}
		aria-label={showPassword ? 'Hide password' : 'Show password'}
		aria-pressed={showPassword}
	>
		{#if showPassword}
			<svg class="w-[22px] fill-none stroke-current stroke-[1.8] [stroke-linecap:round] [stroke-linejoin:round]" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 10.7a2 2 0 002.7 2.7M9.9 4.2A10.4 10.4 0 0112 4c5.5 0 9 5.5 9 5.5a15.6 15.6 0 01-2.3 2.8M6.6 6.6A15.5 15.5 0 003 9.5S6.5 15 12 15c1 0 2-.2 2.9-.5" /></svg>
		{:else}
			<svg class="w-[22px] fill-none stroke-current stroke-[1.8] [stroke-linecap:round] [stroke-linejoin:round]" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12s3.5-5.5 9-5.5 9 5.5 9 5.5-3.5 5.5-9 5.5S3 12 3 12Z" /><circle cx="12" cy="12" r="2.5" /></svg>
		{/if}
	</button>
</div>
