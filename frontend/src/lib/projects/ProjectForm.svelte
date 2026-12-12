<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { untrack } from 'svelte';
	import ProjectCenterPicker from './ProjectCenterPicker.svelte';
	import {
		MAX_MAP_LATITUDE, MAX_PROJECT_DESCRIPTION, MAX_PROJECT_NAME, parseProjectCenter,
		type ProjectCenter, type ProjectFormErrors, type ProjectFormValues
	} from './project';

	let { style, values, errors, message, editing = false, onSave, onCancel, cancelHref }: {
		style?: string;
		values?: ProjectFormValues;
		errors?: ProjectFormErrors;
		message?: string;
		editing?: boolean;
		onSave?: (data: FormData) => void;
		onCancel?: () => void;
		cancelHref?: string;
	} = $props();

	let longitude = $state(untrack(() => values?.longitude ?? ''));
	let latitude = $state(untrack(() => values?.latitude ?? ''));
	let saving = $state(false);
	const center = $derived(parseProjectCenter(longitude, latitude));
	const inputClass = 'w-full rounded-lg border border-ui-border-default bg-ui-bg-surface px-3 py-2 text-ui-text-primary';

	function select(point: ProjectCenter) {
		longitude = String(point.longitude);
		latitude = String(point.latitude);
	}

	const submit: SubmitFunction = ({ formData, cancel }) => {
		if (onSave) {
			cancel();
			onSave(formData);
			return;
		}
		if (saving) {
			cancel();
			return;
		}
		saving = true;
		return async ({ update }) => {
			try {
				await update();
			} finally {
				saving = false;
			}
		};
	};
</script>

<form method="POST" use:enhance={submit} class="grid gap-5">
	{#if message}
		<p role="alert" class="text-sm text-ui-error">{message}</p>
	{:else if errors && Object.keys(errors).length}
		<p role="alert" class="text-sm text-ui-error">Check the highlighted fields and try again.</p>
	{/if}
	<label class="grid gap-2 text-sm font-semibold">
		Project name
		<input name="name" type="text" required maxlength={MAX_PROJECT_NAME} value={values?.name ?? ''}
			aria-invalid={errors?.name ? 'true' : undefined} aria-describedby={errors?.name ? 'project-name-error' : undefined} class={inputClass} />
		{#if errors?.name}<span id="project-name-error" class="text-ui-error">{errors.name}</span>{/if}
	</label>
	<label class="grid gap-2 text-sm font-semibold">
		Description <span class="sr-only">(optional)</span>
		<textarea name="description" rows="3" maxlength={MAX_PROJECT_DESCRIPTION} class={inputClass} value={values?.description ?? ''}
			aria-invalid={errors?.description ? 'true' : undefined} aria-describedby={errors?.description ? 'project-description-error' : undefined}></textarea>
		{#if errors?.description}<span id="project-description-error" class="text-ui-error">{errors.description}</span>{/if}
	</label>

	<fieldset class="grid min-w-0 gap-3">
		<legend class="mb-2 text-sm font-semibold">Project center</legend>
		{#if style}
			<p class="text-sm text-ui-text-secondary">Select a point on the map, use the map center, or enter coordinates.</p>
			<ProjectCenterPicker {style} {center} onSelect={select} />
		{:else}
			<p class="text-sm text-ui-text-secondary">The map is unavailable. Enter the coordinates below.</p>
		{/if}
		<div class="grid gap-4 sm:grid-cols-2">
			<label class="grid gap-2 text-sm font-semibold">
				Latitude
				<input name="latitude" type="number" required step="any" min={-MAX_MAP_LATITUDE} max={MAX_MAP_LATITUDE}
					value={latitude} oninput={(event) => { latitude = event.currentTarget.value; }}
					aria-invalid={errors?.latitude ? 'true' : undefined} aria-describedby={errors?.latitude ? 'project-latitude-error' : undefined} class={inputClass} />
				{#if errors?.latitude}<span id="project-latitude-error" class="text-ui-error">{errors.latitude}</span>{/if}
			</label>
			<label class="grid gap-2 text-sm font-semibold">
				Longitude
				<input name="longitude" type="number" required step="any" min="-180" max="180"
					value={longitude} oninput={(event) => { longitude = event.currentTarget.value; }}
					aria-invalid={errors?.longitude ? 'true' : undefined} aria-describedby={errors?.longitude ? 'project-longitude-error' : undefined} class={inputClass} />
				{#if errors?.longitude}<span id="project-longitude-error" class="text-ui-error">{errors.longitude}</span>{/if}
			</label>
		</div>
	</fieldset>

	<div class="flex flex-wrap items-center gap-4">
		<button type="submit" disabled={saving}
			class="min-h-[44px] rounded-lg bg-ui-primary px-4 font-semibold text-ui-on-primary hover:bg-ui-primary-hover disabled:bg-ui-disabled-bg disabled:text-ui-disabled-text">
			{editing ? (saving ? 'Saving changes…' : 'Save changes') : (saving ? 'Creating project…' : 'Create project')}
		</button>
		{#if cancelHref}
			<a href={cancelHref} class="inline-flex min-h-[44px] items-center px-2 font-semibold text-ui-text-link hover:underline">Cancel</a>
		{:else if onCancel}
			<button type="button" onclick={onCancel} class="min-h-[44px] px-2 font-semibold text-ui-text-link hover:underline">Cancel</button>
		{/if}
	</div>
</form>
