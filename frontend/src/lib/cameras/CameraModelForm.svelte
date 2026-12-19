<script lang="ts">
	import { enhance } from '$app/forms';
	import { onDestroy, tick, untrack } from 'svelte';
	import { cameraPhotoAccept, cameraPhotoMaxBytes } from './photo.ts';
	import { catalogAction } from './catalog.ts';
	import { measurementLimits, modelFields, specificationGroups, type CameraMake, type ModelFields } from './fields.ts';
	import { interpolateSensorDimensions, type SensorDimensionsMm } from './optics.ts';
	import { estimateModelSensor, sensorOpticsFields } from './sensor-estimate.ts';

	let { makes, edit, currentMakeId, values = {}, errors = {}, estimate, makeName = '', makeError, makeMessage, saveError, photoError, photoUrl, query, back, simulate }: {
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
		photoError?: string;
		photoUrl?: string;
		simulate?: (action: 'save' | 'addMake', data: FormData) => void;
		query: URLSearchParams;
		back: string;
	} = $props();
	const choices = $derived(makes.filter((make) => make.is_active || make.id === currentMakeId));
	const firstError = $derived(modelFields.find((name) => errors[name]));
	let submitting = $state<'model' | 'make' | null>(null);

	let draft = $state<ModelFields>(untrack(() => ({ ...values })));
	$effect(() => { draft = { ...values }; });

	let photoInput: HTMLInputElement;
	let preview = $state('');
	let photoName = $state('');
	let photoIssue = $state('');
	let checkingPhoto = $state(false);
	let removePhoto = $state(false);
	let dismissedPhotoError = $state<string | undefined>();
	const visiblePhotoError = $derived(photoIssue || (photoError === dismissedPhotoError ? '' : photoError));
	const firstErrorId = $derived(firstError === 'make_id' ? 'camera-make' : firstError ? `camera-${firstError}`
		: photoError && photoError !== dismissedPhotoError ? 'camera-photo' : null);
	let previewRequest = 0;

	function clearPreview() {
		previewRequest += 1;
		if (preview) URL.revokeObjectURL(preview);
		preview = '';
		photoName = '';
		checkingPhoto = false;
	}

	onDestroy(clearPreview);

	async function choosePhoto() {
		clearPreview();
		photoIssue = '';
		dismissedPhotoError = photoError;
		const file = photoInput.files?.[0];
		if (!file) return;
		if (file.size > cameraPhotoMaxBytes || file.size === 0 || (file.type && !cameraPhotoAccept.split(',').includes(file.type))) {
			photoIssue = 'Choose a JPEG, PNG, or WebP photo up to 2 MiB.';
			photoInput.value = '';
			return;
		}
		const request = previewRequest;
		const url = URL.createObjectURL(file);
		const image = new Image();
		image.src = url;
		checkingPhoto = true;
		try {
			await image.decode();
			if (request !== previewRequest) return;
			preview = url;
			photoName = file.name;
			removePhoto = false;
		} catch {
			if (request !== previewRequest) return;
			photoIssue = 'This photo could not be opened. Choose a different file.';
			photoInput.value = '';
		} finally {
			if (request === previewRequest) checkingPhoto = false;
			if (preview !== url) URL.revokeObjectURL(url);
		}
	}

	function clearPhotoSelection() {
		clearPreview();
		photoInput.value = '';
		photoIssue = '';
		dismissedPhotoError = photoError;
	}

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
	<form method="POST" enctype="multipart/form-data" action={catalogAction('save', query)}
		use:enhance={({ cancel, action, formData }) => {
			if (submitting) { cancel(); return; }
			const addingMake = action.searchParams.has('/addMake');
			if (addingMake) {
				formData.delete('photo');
				formData.delete('remove_photo');
			} else if (checkingPhoto || photoIssue) {
				cancel();
				photoInput.focus();
				return;
			} else {
				dismissedPhotoError = undefined;
			}
			if (simulate) {
				cancel();
				simulate(addingMake ? 'addMake' : 'save', formData);
				if (addingMake) void tick().then(() => document.getElementById('camera-make')?.focus());
				return;
			}
			submitting = addingMake ? 'make' : 'model';
			return async ({ update, result }) => {
				try {
					await update({ reset: false });
					submitting = null;
					await tick();
					if (result.type === 'failure' || (addingMake && result.type === 'success')) {
						const target = addingMake
							? (result.type === 'success' ? 'camera-make' : 'new-make')
							: 'camera-model-save-feedback';
						document.getElementById(target)?.focus();
						if (addingMake && result.type === 'success') {
							const input = document.querySelector<HTMLInputElement>('#new-make');
							if (input) input.value = '';
						}
					}
				} finally {
					submitting = null;
				}
			};
		}}>
		<!-- Make saving the model the default action when Enter is pressed in a field. -->
		<button type="submit" hidden disabled={!!submitting || choices.length === 0 || checkingPhoto}>Save camera model</button>
		<section class="form-section" aria-labelledby="identity-title">
			<h2 id="identity-title">Model identity</h2>
			<div class="fields fields--three">
				<div>
					<label for="camera-make">Make</label>
					<select id="camera-make" name="make_id" value={draft.make_id ?? ''} onchange={(event) => (draft.make_id = event.currentTarget.value)} required
						aria-invalid={!!errors.make_id} aria-describedby={errors.make_id ? 'make-id-error' : undefined}>
						<option value="">{choices.length ? 'Select a make' : 'Add a make first'}</option>
						{#each choices as make (make.id)}
							<option value={make.id}>{make.name}{make.is_active ? '' : ' (inactive)'}</option>
						{/each}
					</select>
					{#if errors.make_id}<p class="field-error" id="make-id-error">{errors.make_id}</p>{/if}
					{#if makeMessage}<p class="make-notice" role="status">{makeMessage}</p>{/if}
					<details open={!!makeError || choices.length === 0}>
						<summary>Add a make</summary>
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
						<input id={`camera-${name}`} name={name} value={draft[name] ?? ''} oninput={(event) => (draft[name] = event.currentTarget.value)} required
							maxlength={name === 'model' ? 200 : undefined} placeholder={name === 'sensor_size' ? 'e.g. 1/2.8″' : undefined}
							aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `error-${name}` : undefined} />
						{#if errors[name]}<p class="field-error" id={`error-${name}`}>{errors[name]}</p>{/if}
					</div>
				{/each}
			</div>
		</section>

		{#snippet measurements(group: (typeof specificationGroups)[number])}
			<fieldset>
				<legend class:sr-only={group.label === 'Resolution'}>{group.label}</legend>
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
		{/snippet}

		<section class="form-section" aria-labelledby="resolution-title">
			<h2 id="resolution-title">Resolution</h2>
			{@render measurements(specificationGroups[0])}
		</section>

		<section class="form-section" aria-labelledby="optics-title">
			<h2 id="optics-title">Lens and coverage</h2>
			<div class="optics-grid">
				<div class="optics-fields">
					{@render measurements(specificationGroups[1])}
					{@render measurements(specificationGroups[3])}
					{@render measurements(specificationGroups[2])}
				</div>
				<div class="dimensions">
					<h3>Effective image dimensions</h3>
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
				</div>
			</div>
		</section>

		<section class="form-section" aria-labelledby="photo-title">
			<h2 id="photo-title">Camera photo <span>(optional)</span></h2>
			<div class="photo-layout">
				{#if preview || (photoUrl && !removePhoto)}
					<div class="photo-preview">
						<img src={preview || photoUrl} alt="Selected camera" />
					</div>
				{/if}
				<div class="photo-controls">
					<label for="camera-photo">{photoUrl && !removePhoto ? 'Choose a replacement photo' : 'Choose a photo'}</label>
					<input id="camera-photo" name="photo" type="file" accept={cameraPhotoAccept} bind:this={photoInput}
						onchange={choosePhoto} disabled={!!submitting}
						aria-invalid={!!visiblePhotoError} aria-describedby={visiblePhotoError ? 'photo-help photo-error' : 'photo-help'} />
					<p class="hint" id="photo-help">JPEG, PNG, or WebP. Up to 2 MiB.</p>
					{#if visiblePhotoError}<p class="field-error" id="photo-error" role="alert">{visiblePhotoError}</p>{/if}
					{#if checkingPhoto}<p class="hint" role="status">Checking photo…</p>{/if}
					{#if photoName}<p class="hint filename" role="status">{photoName}</p>{/if}
					{#if photoName || photoIssue || visiblePhotoError}
						<button class="secondary" type="button" onclick={() => { clearPhotoSelection(); photoInput.focus(); }}
							disabled={!!submitting}>Clear photo selection</button>
					{/if}
					{#if photoUrl}
						<label class="remove-photo">
							<input name="remove_photo" type="checkbox" bind:checked={removePhoto} disabled={!!submitting}
								onchange={(event) => { if (event.currentTarget.checked) clearPhotoSelection(); }} />
							Remove saved photo
						</label>
					{/if}
				</div>
			</div>
		</section>

		<div class="save-actions">
			<button type="submit" disabled={!!submitting || choices.length === 0 || checkingPhoto}>
				{submitting === 'model' ? 'Saving…' : edit ? 'Save changes' : 'Create camera model'}
			</button>
			<a class="cancel" href={back}>Cancel</a>
			{#if submitting === 'model'}
				<p class="sr-only" role="status">Saving camera model…</p>
			{:else if saveError || firstErrorId}
				<div id="camera-model-save-feedback" class="feedback" role="group" aria-label="Save error" tabindex="-1">
					<p role="status">{saveError ?? 'Couldn’t save the camera model. Check the highlighted fields.'}</p>
					{#if firstErrorId}
						<a href={`#${firstErrorId}`}>Go to first error</a>
					{/if}
				</div>
			{/if}
		</div>
	</form>
</section>

<style>
	.panel { max-width: 980px; margin-inline: auto; }
	h2 { margin: 0 0 14px; font-size: 1.16rem; font-weight: 750; }
	h2 span, .hint { color: var(--color-text-secondary); font-size: .85rem; font-weight: 500; }
	h3 { margin: 0 0 8px; font-size: .94rem; font-weight: 700; }
	.form-section { min-width: 0; padding: clamp(14px, 3vw, 24px); border: 1px solid var(--color-border-default); border-radius: 12px; background: var(--color-bg-elevated); }
	.optics-grid, .optics-fields { display: grid; min-width: 0; gap: 14px; }
	.dimensions { align-self: start; min-width: 0; padding: 14px; border-radius: 8px; background: var(--color-bg-subtle); }
	.photo-layout { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 14px; }
	.photo-controls { flex: 1 1 250px; min-width: 0; }
	.photo-preview { display: grid; width: min(160px, 100%); aspect-ratio: 4 / 3; place-items: center; border-radius: 8px; background: var(--color-bg-subtle); overflow: hidden; }
	.photo-preview img { width: 100%; height: 100%; object-fit: contain; }
	.hint { margin: 5px 0 0; }
	.filename { overflow-wrap: anywhere; }
	.remove-photo { display: flex; gap: 8px; align-items: center; margin-top: 12px; }
	.remove-photo input { width: 18px; min-height: 18px; accent-color: var(--color-primary); }
	input[type='file']::file-selector-button { margin-right: 8px; cursor: pointer; font-weight: 650; color: var(--color-text-link); }
	header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 20px; }
	h1 { margin: 0; font-family: Georgia, serif; font-size: clamp(1.6rem, 3vw, 2rem); font-weight: 700; line-height: 1.2; }
	a, summary { color: var(--color-text-link); font-weight: 650; }
	form { display: grid; gap: 16px; margin-top: 20px; }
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
	@media (min-width: 48rem) { .optics-grid { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); } }
	@media (min-width: 40rem) { .fields--three { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
	@media (max-width: 30rem) { .fields { grid-template-columns: 1fr; } }
</style>
