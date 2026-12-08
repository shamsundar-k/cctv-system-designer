<script lang="ts">
	import { enhance } from '$app/forms';
	import { tick } from 'svelte';
	import { measurementLimits, modelFields, specificationGroups, type CameraMake, type ModelFields } from './fields';

	let { makes, edit, currentMakeId, values = {}, errors = {}, makeName = '', makeError, makeMessage, message, saved = false }: {
		makes: CameraMake[];
		edit: string | null;
		currentMakeId?: string;
		values?: ModelFields;
		errors?: ModelFields;
		makeName?: string;
		makeError?: string;
		makeMessage?: string;
		message?: string;
		saved?: boolean;
	} = $props();
	const editQuery = $derived(edit ? `&edit=${edit}` : '');
	const choices = $derived(makes.filter((make) => make.is_active || make.id === currentMakeId));
	const firstError = $derived(modelFields.find((name) => errors[name]));
	const firstErrorId = $derived(firstError === 'make_id' ? 'camera-make' : `camera-${firstError}`);
	let submitting = $state<'model' | 'make' | null>(null);
</script>

<section class="panel" aria-labelledby="camera-model-form-title">
	<header>
		<h2 id="camera-model-form-title">{edit ? 'Edit camera model' : 'Add camera model'}</h2>
		{#if edit}<a href="/admin/lab/camera-models">Cancel editing</a>{/if}
	</header>
	<form method="POST" action={`?/save${editQuery}`} use:enhance={({ cancel, action }) => {
		if (submitting) { cancel(); return; }
		const addingMake = action.searchParams.has('/addMake');
		submitting = addingMake ? 'make' : 'model';
		return async ({ update, result }) => {
			try {
				await update({ reset: false });
				await tick();
				if (result.type === 'success' || result.type === 'failure') {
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
			<div class="fields">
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
						<summary>Add make</summary>
						<label for="new-make">New make name</label>
						<input id="new-make" name="make_name" value={makeName} maxlength="150"
							aria-invalid={!!makeError} aria-describedby={makeError ? 'make-name-error' : undefined} />
						{#if makeError}<p class="field-error" id="make-name-error">{makeError}</p>{/if}
						<button type="submit" class="secondary" formaction={`?/addMake${editQuery}`} formnovalidate disabled={!!submitting}>{submitting === 'make' ? 'Saving make…' : 'Save make'}</button>
					</details>
				</div>
				{#each [{ name: 'model', label: 'Model name' }, { name: 'sensor_size', label: 'Sensor size' }] as field}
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
				<div class="fields">
					{#each group.fields as { name, label, kind } (name)}
						<div>
							<label for={`camera-${name}`}>{label}</label>
							<input type="number" id={`camera-${name}`} {name} value={values[name] ?? ''} {...measurementLimits[kind]}
								aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `error-${name}` : undefined} />
							{#if errors[name]}<p class="field-error" id={`error-${name}`}>{errors[name]}</p>{/if}
						</div>
					{/each}
				</div>
			</fieldset>
		{/each}
		<div class="save-actions">
			<button type="submit" disabled={!!submitting || choices.length === 0}>
				{submitting === 'model' ? 'Saving…' : edit ? 'Save changes' : 'Create camera model'}
			</button>
			{#if submitting === 'model'}
				<p class="sr-only" role="status">Saving camera model…</p>
			{:else if message || firstError}
				<div id="camera-model-save-feedback" class="feedback" class:saved role="group" aria-label="Save result" tabindex="-1">
					<p role="status">{message ?? 'Couldn’t save the camera model. Check the highlighted fields.'}</p>
					{#if saved}
						<a href="/admin/lab/camera-models">View camera models</a>
					{:else if firstError}
						<a href={`#${firstErrorId}`}>Go to first error</a>
					{/if}
				</div>
			{/if}
		</div>
	</form>
</section>

<style>
	.panel { border: 1px solid var(--color-border-default); border-radius: 14px; background: var(--color-bg-elevated); padding: clamp(16px, 4vw, 26px); }
	header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 20px; }
	h2 { margin: 0; font-size: 1.25rem; }
	a, summary { color: var(--color-text-link); font-weight: 650; }
	form { display: grid; gap: 18px; margin-top: 18px; }
	fieldset { min-width: 0; margin: 0; padding: 12px; border: 1px solid var(--color-border-default); border-radius: 8px; }
	legend { padding: 0 5px; font-size: .9rem; font-weight: 700; }
	.fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 150px), 1fr)); gap: 12px; }
	label { display: block; margin-bottom: 5px; color: var(--color-text-secondary); font-size: .82rem; font-weight: 650; }
	input, select { width: 100%; min-height: 42px; padding: 7px 10px; border: 1px solid var(--color-border-default); border-radius: 7px; background: var(--color-bg-surface); color: var(--color-text-primary); font: inherit; }
	[aria-invalid='true'] { border-color: var(--color-danger, #b42318); }
	.field-error { margin: 5px 0 0; color: var(--color-danger, #b42318); font-size: .82rem; }
	details { margin-top: 9px; font-size: .86rem; }
	summary { cursor: pointer; }
	details label { margin-top: 8px; }
	button { justify-self: start; min-height: 42px; padding: 7px 14px; border: 1px solid transparent; border-radius: 7px; background: var(--color-accent); color: var(--color-on-accent); font: inherit; font-weight: 700; cursor: pointer; }
	button.secondary { margin-top: 7px; background: var(--color-bg-surface); color: var(--color-text-link); border-color: var(--color-border-default); }
	button:disabled { cursor: not-allowed; opacity: .55; }
	.save-actions { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 10px 14px; }
	.feedback { flex: 1 1 240px; padding: 9px 12px; border: 1px solid var(--color-danger, #b42318); border-radius: 7px; background: var(--color-bg-surface); }
	.feedback.saved { border-color: var(--color-primary); background: var(--color-selected-bg); }
	.feedback p { margin: 0; font-weight: 650; }
	.feedback a { display: inline-block; margin-top: 4px; }
	.make-notice { margin: 5px 0 0; color: var(--color-text-secondary); font-size: .86rem; }
</style>
