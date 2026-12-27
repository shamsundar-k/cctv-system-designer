<script lang="ts">
	import PasswordToggleIcon from './PasswordToggleIcon.svelte';

	type PasswordInputProps = {
		id?: string;
		name?: string;
		autocomplete?: 'current-password' | 'new-password' | 'off';
		required?: boolean;
		minlength?: number;
		maxlength?: number;
		ariaDescribedby?: string;
		ariaInvalid?: 'true' | 'false' | boolean;
		invalid?: boolean;
		showToggle?: boolean;
		ariaLabelShow?: string;
		ariaLabelHide?: string;
		visible?: boolean;
	};

	let {
		id = 'password',
		name = 'password',
		autocomplete = 'current-password',
		required = true,
		minlength,
		maxlength,
		ariaDescribedby,
		ariaInvalid,
		invalid = false,
		showToggle = true,
		ariaLabelShow = 'Show password',
		ariaLabelHide = 'Hide password',
		visible = $bindable(false)
	}: PasswordInputProps = $props();
</script>

<div class="relative">
	<input
		class="h-[54px] w-full rounded-[10px] border bg-ui-bg-elevated pl-4 text-ui-text-primary outline-none transition-[border-color,box-shadow] duration-[160ms] focus:border-ui-border-focus focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-border-focus)_18%,transparent)] {showToggle
			? 'pr-[54px]'
			: 'pr-4'} {invalid ? 'border-ui-error' : 'border-ui-border-default'}"
		{id}
		{name}
		type={visible ? 'text' : 'password'}
		{autocomplete}
		{minlength}
		{maxlength}
		aria-describedby={ariaDescribedby}
		aria-invalid={ariaInvalid}
		{required}
	/>
	{#if showToggle}
		<button
			type="button"
			class="absolute top-1/2 right-[7px] grid h-[42px] w-[42px] -translate-y-1/2 cursor-pointer place-items-center rounded-lg border-0 bg-transparent text-ui-text-muted hover:bg-ui-interactive-hover hover:text-ui-text-primary"
			onclick={() => (visible = !visible)}
			aria-label={visible ? ariaLabelHide : ariaLabelShow}
			aria-pressed={visible}
		>
			<PasswordToggleIcon {visible} />
		</button>
	{/if}
</div>
