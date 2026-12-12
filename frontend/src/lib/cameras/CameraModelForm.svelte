<script lang="ts">
	import { enhance } from '$app/forms';
	import { tick, untrack } from 'svelte';
	import { catalogAction } from './catalog';
	import { measurementLimits, modelFields, specificationGroups, type CameraMake, type ModelFields } from './fields';
	import { interpolateSensorDimensions, type SensorDimensionsMm } from './optics';
	import { estimateModelSensor, sensorOpticsFields } from './sensor-estimate';

	let { makes, edit, currentMakeId, values = {}, errors = {}, estimate, makeName = '', makeError, makeMessage, saveError, query, back }: {
		makes: CameraMake[];
		edit: string | null;
		currentMakeId?: string;
		values?: ModelFields;
		errors?: ModelFields;
		estimate?: SensorDimensionsMm | null;
		makeName?: string;
		makeError?: string;
		makeMessage?: string;
		saveError?: string;
		query: URLSearchParams;
		back: string;
	} = $props();
	const choices = $derived(makes.filter((make) => make.is_active || make.id === currentMakeId));
	const firstError = $derived(modelFields.find((name) => errors[name]));
	const firstErrorId = $derived(firstError === 'make_id' ? 'camera-make' : `camera-${firstError}`);
	let submitting = $state<'model' | 'make' | null>(null);
	// The route remounts the form when it loads another model or receives an action result.
	const draft = $state<ModelFields>(untrack(() => ({ ...values })));
	const opticsChanged = $derived(sensorOpticsFields.some((field) => draft[field] !== values[field]));
	const savedEstimate = $derived(opticsChanged ? null : estimate);
	const dimensions = $derived(savedEstimate ?? estimateModelSensor(draft));
	const dimensionNumber = new Intl.NumberFormat('en', { maximumSignificantDigits: 6 });

	function updateMeasurement(name: keyof ModelFields, input: HTMLInputElement) {
		draft[name] = input.validity.badInput ? 'NaN' : input.value;
	}

	function formatDimensions(width: number, height: number) {
		return `${dimensionNumber.format(width)} × ${dimensionNumber.format(height)} mm`;
	}
</script>

<section class="panel" aria-labelledby="camera-model-form-title">
	<header>
		<h1 id="camera-model-form-title">{edit ? 'Edit camera model' : 'Add camera model'}</h1>
		<a href={back}>← Camera models</a>
	</header>
	<form method="POST" action={catalogAction('save', query)} use:enhance={({ cancel, action }) => {
		if (submitting) { cancel(); return; }
		const addingMake = action.searchParams.has('/addMake');
		submitting = addingMake ? 'make' : 'model';
		return async ({ update, result }) => {
			try {
				await update({ reset: false });
				await tick();
				if (result.type === 'failure' || (addingMake && result.type === 'success')) {
					const target = addingMake
						? (result.type === 'success' ? 'camera-make' : 'new-make')
						: 'camera-model-save-feedback';
					document.getElementById(target)?.focus();
				}
			} finally {
				submitting = null;
			}
		};
	}}>
		<!-- Make saving the model the default action when Enter is pressed in a field. -->
		<button type="submit" hidden disabled={!!submitting || choices.length === 0}>Save camera model</button>
		<fieldset>
			<legend>Identity</legend>
			<div class="fields fields--three">
				<div>
					<label for="camera-make">Make</label>
					<select id="camera-make" name="make_id" value={values.make_id ?? ''} required
						aria-invalid={!!errors.make_id} aria-describedby={errors.make_id ? 'make-id-error' : undefined}>
						<option value="">{choices.length ? 'Select a make' : 'Add a make first'}</option>
						{#each choices as make (make.id)}
							<option value={make.id}>{make.name}{make.is_active ? '' : ' (inactive)'}</option>
						{/each}
					</select>
					{#if errors.make_id}<p class="field-error" id="make-id-error">{errors.make_id}</p>{/if}
					{#if makeMessage}<p class="make-notice" role="status">{makeMessage}</p>{/if}
					<details open={!!makeError || choices.length === 0}>
						<summary>+ Add make</summary>
						<label for="new-make">New make name</label>
						<input id="new-make" name="make_name" value={makeName} maxlength="150"
							aria-invalid={!!makeError} aria-describedby={makeError ? 'make-name-error' : undefined} />
						{#if makeError}<p class="field-error" id="make-name-error">{makeError}</p>{/if}
						<button type="submit" class="secondary" formaction={catalogAction('addMake', query)} formnovalidate disabled={!!submitting}>{submitting === 'make' ? 'Saving make…' : 'Save make'}</button>
					</details>
				</div>
				{#each [{ name: 'model', label: 'Model number' }, { name: 'sensor_size', label: 'Sensor optical format' }] as field}
					{@const name = field.name as 'model' | 'sensor_size'}
					<div>
						<label for={`camera-${name}`}>{field.label}</label>
						<input id={`camera-${name}`} name={name} value={values[name] ?? ''} required
							maxlength={name === 'model' ? 200 : undefined} placeholder={name === 'sensor_size' ? 'e.g. 1/2.8″' : undefined}
							aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `error-${name}` : undefined} />
						{#if errors[name]}<p class="field-error" id={`error-${name}`}>{errors[name]}</p>{/if}
					</div>
				{/each}
			</div>
		</fieldset>

		{#each specificationGroups as group (group.label)}
			<fieldset>
				<legend>{group.label}</legend>
				<div class="fields" class:fields--three={group.fields.length === 3}>
					{#each group.fields as { name, label, kind } (name)}
						<div>
							<label for={`camera-${name}`}>{label}</label>
							<input type="number" id={`camera-${name}`} {name} value={values[name] ?? ''} {...measurementLimits[kind]}
								oninput={(event) => updateMeasurement(name, event.currentTarget)}
								aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `error-${name}` : undefined} />
							{#if errors[name]}<p class="field-error" id={`error-${name}`}>{errors[name]}</p>{/if}
						</div>
					{/each}
				</div>
			</fieldset>
		{/each}
		<fieldset>
			<legend>Effective image dimensions</legend>
			<div role="status" aria-atomic="true" class="text-sm text-ui-text-secondary">
				{#if dimensions}
					{@const [width, height] = interpolateSensorDimensions(dimensions, 0.5)}
					<dl class="flex flex-wrap gap-x-2">
						<dt>{savedEstimate ? 'Saved estimate' : 'Estimate from focal length and FOV'}</dt>
						<dd class="font-semibold tabular-nums">{formatDimensions(width, height)}</dd>
					</dl>
					{#if dimensions.length === 4}
						<p class="mt-1">At the midpoint of the focal-length range.</p>
					{/if}
				{:else}
					<p>Enter valid focal lengths and FOV angles to see the estimate.</p>
				{/if}
			</div>
			{#if dimensions?.length === 4}
				<details>
					<summary>Wide and tele estimates</summary>
					<dl class="mt-2 grid gap-1 text-sm text-ui-text-secondary">
						<div class="flex flex-wrap gap-x-2">
							<dt>Wide</dt>
							<dd class="font-semibold tabular-nums">{formatDimensions(dimensions[0], dimensions[1])}</dd>
						</div>
						<div class="flex flex-wrap gap-x-2">
							<dt>Tele</dt>
							<dd class="font-semibold tabular-nums">{formatDimensions(dimensions[2], dimensions[3])}</dd>
						</div>
					</dl>
				</details>
			{/if}
		</fieldset>
		<div class="save-actions">
			<button type="submit" disabled={!!submitting || choices.length === 0}>
				{submitting === 'model' ? 'Saving…' : edit ? 'Save changes' : 'Create camera model'}
			</button>
			<a class="cancel" href={back}>Cancel</a>
			{#if submitting === 'model'}
				<p class="sr-only" role="status">Saving camera model…</p>
			{:else if saveError || firstError}
				<div id="camera-model-save-feedback" class="feedback" role="group" aria-label="Save error" tabindex="-1">
					<p role="status">{saveError ?? 'Couldn’t save the camera model. Check the highlighted fields.'}</p>
					{#if firstError}
						<a href={`#${firstErrorId}`}>Go to first error</a>
					{/if}
				</div>
			{/if}
		</div>
	</form>
</section>

<style>
	.panel { border: 1px solid var(--color-border-default); border-radius: 14px; background: var(--color-bg-elevated); padding: clamp(14px, 2vw, 20px); }
	header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 20px; }
	h1 { margin: 0; font-family: Georgia, serif; font-size: clamp(1.6rem, 3vw, 2rem); font-weight: 700; line-height: 1.2; }
	a, summary { color: var(--color-text-link); font-weight: 650; }
	form { display: grid; gap: 12px; margin-top: 12px; }
	fieldset { min-width: 0; margin: 0; padding: 8px 12px 12px; border: 1px solid var(--color-border-default); border-radius: 8px; }
	legend { padding: 0 5px; font-size: .9rem; font-weight: 700; }
	.fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
	label { display: block; margin-bottom: 5px; color: var(--color-text-secondary); font-size: .82rem; font-weight: 650; }
	input, select { width: 100%; min-height: 42px; padding: 7px 10px; border: 1px solid var(--color-border-default); border-radius: 7px; background: var(--color-bg-surface); color: var(--color-text-primary); font: inherit; }
	[aria-invalid='true'] { border-color: var(--color-error); }
	.field-error { margin: 5px 0 0; color: var(--color-error); font-size: .82rem; }
	details { margin-top: 9px; font-size: .86rem; }
	summary { cursor: pointer; }
	details label { margin-top: 8px; }
	button { justify-self: start; min-height: 42px; padding: 7px 14px; border: 1px solid transparent; border-radius: 7px; background: var(--color-accent); color: var(--color-on-accent); font: inherit; font-weight: 700; cursor: pointer; }
	button.secondary { margin-top: 7px; background: var(--color-bg-surface); color: var(--color-text-link); border-color: var(--color-border-default); }
	button:disabled { cursor: not-allowed; opacity: .55; }
	.save-actions { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 10px 14px; }
	.feedback { flex: 1 1 240px; padding: 9px 12px; border: 1px solid var(--color-error); border-radius: 7px; background: var(--color-bg-surface); }
	.cancel { padding: 9px 8px; }
	.feedback p { margin: 0; font-weight: 650; }
	.feedback a { display: inline-block; margin-top: 4px; }
	.make-notice { margin: 5px 0 0; color: var(--color-text-secondary); font-size: .86rem; }
	@media (min-width: 56rem) {
		form { grid-template-columns: repeat(2, minmax(0, 1fr)); }
		.save-actions { grid-column: 1 / -1; }
	}
	@media (min-width: 70rem) { form { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
	@media (min-width: 40rem) { .fields--three { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
	@media (max-width: 30rem) { .fields { grid-template-columns: 1fr; } }
</style>
