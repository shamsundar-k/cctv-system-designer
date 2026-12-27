<script lang="ts">
	let { label, value, min, max, step, sliderStep, readOnly = false, onChange }: {
		label: string;
		value: number;
		min: number;
		max: number;
		step: number;
		sliderStep?: number;
		readOnly?: boolean;
		onChange: (value: number) => boolean;
	} = $props();
	let invalid = $state(false);

	function inputNumber(input: HTMLInputElement) {
		invalid = !input.validity.valid || !onChange(input.valueAsNumber);
	}

	function restoreInvalid(input: HTMLInputElement) {
		if (!invalid) return;
		input.value = String(value);
		invalid = false;
	}
</script>

<div class="grid min-w-0 gap-1.5">
	<label class="grid min-w-0 gap-1.5 text-xs font-semibold">
		{label}
		<input type="number" {value} {min} {max} {step} readonly={readOnly} required
			aria-invalid={invalid}
			class="w-full min-w-0 rounded-md border border-ui-border-default bg-ui-bg-surface px-2.5 py-1.5 text-sm font-normal tabular-nums aria-invalid:border-ui-error read-only:bg-ui-bg-subtle"
			oninput={(event) => inputNumber(event.currentTarget)}
			onblur={(event) => restoreInvalid(event.currentTarget)} />
	</label>
	{#if sliderStep !== undefined && !readOnly && min !== max}
		<input type="range" aria-label={`${label} slider`} {value} {min} {max} step={sliderStep}
			class="w-full cursor-pointer accent-ui-primary" oninput={(event) => {
				if (onChange(event.currentTarget.valueAsNumber)) invalid = false;
			}} />
	{/if}
	{#if invalid}<p role="alert" class="text-xs text-ui-error">Enter a valid value from {min} to {max}.</p>{/if}
</div>
