<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { untrack } from 'svelte';
	import ToastNotice from '#lib/feedback/ToastNotice.svelte';
	import ProjectCenterPicker from './ProjectCenterPicker.svelte';
	import ProjectMapStyleField from './ProjectMapStyleField.svelte';
	import { DEFAULT_PROJECT_MAP_STYLE, isProjectMapStyle, projectMapStyleUrl } from './project-map-style';
	import {
		MAX_MAP_LATITUDE, MAX_PROJECT_DESCRIPTION, MAX_PROJECT_NAME, parseProjectCenter,
		type ProjectCenter, type ProjectFormErrors, type ProjectFormValues
	} from './project';

	let { style, values, feedback, editing = false, onSave, onCancel, cancelHref }: {
		style?: string;
		values?: ProjectFormValues;
		feedback?: { errors?: ProjectFormErrors; message?: string } | null;
		editing?: boolean;
		onSave?: (data: FormData) => void;
		onCancel?: () => void;
		cancelHref?: string;
	} = $props();

	let longitude = $state(untrack(() => values?.longitude ?? ''));
	let latitude = $state(untrack(() => values?.latitude ?? ''));
	let mapStyle = $state(untrack(() =>
		isProjectMapStyle(values?.mapStyle) ? values.mapStyle : DEFAULT_PROJECT_MAP_STYLE
	));
	let saving = $state(false);
	const center = $derived(parseProjectCenter(longitude, latitude));
	const previewStyle = $derived(projectMapStyleUrl(style, mapStyle));
	const errors = $derived(feedback?.errors);
	const notice = $derived.by(() => {
		const validationErrors = feedback?.errors;
		const title = feedback?.message ?? (validationErrors && Object.keys(validationErrors).length
			? 'Check the highlighted fields and try again.'
			: undefined);
		return title ? { title, tone: 'error' as const } : undefined;
	});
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

<ToastNotice {notice} />
<form method="POST" use:enhance={submit} class="grid gap-5">
	{#if notice}
		<noscript><p role="alert" class="text-sm text-ui-error">{notice.title}</p></noscript>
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

	<label class="grid gap-1 text-sm">Opening zoom
		<input type="number" class={inputClass} name="zoom" required min="0" max="22" step="any" value={values?.zoom ?? 16} />
	</label>
	{#if errors?.zoom}<p class="text-ui-error">{errors.zoom}</p>{/if}
	{#if editing}
		<fieldset class="grid grid-cols-2 gap-3">
			<legend class="mb-2 font-semibold">DORI thresholds (pixels per metre)</legend>
			{#each ['Detect','Observe','Recognize','Identify'] as level,i}
				<label class="grid gap-1 text-sm">{level}
					<input type="number" class={inputClass} name={level} required min="0.001" max="9999999.999" step="0.001" value={values?.thresholds[3-i]} />
				</label>
			{/each}
		</fieldset>
		{#if errors?.thresholds}<p class="text-ui-error">{errors.thresholds}</p>{/if}
	{/if}
	<ProjectMapStyleField bind:value={mapStyle} error={errors?.mapStyle} />

	<fieldset class="grid min-w-0 gap-3">
		<legend class="mb-2 text-sm font-semibold">Project center</legend>
		{#if previewStyle}
			<p class="text-sm text-ui-text-secondary">Select a point on the map, use the map center, or enter coordinates.</p>
			<ProjectCenterPicker style={previewStyle} {center} onSelect={select} />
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
