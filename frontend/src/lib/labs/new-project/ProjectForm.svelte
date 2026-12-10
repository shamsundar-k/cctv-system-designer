<script lang="ts">
	import ProjectCenterPicker from './ProjectCenterPicker.svelte';
	import {
		MAX_MAP_LATITUDE, MAX_PROJECT_DESCRIPTION, MAX_PROJECT_NAME, parseProjectCenter,
		type ProjectCenter, type ProjectFormErrors
	} from './project';

	let { style, errors, onCreate, onCancel }: {
		style?: string;
		errors?: ProjectFormErrors;
		onCreate: (data: FormData) => void;
		onCancel: () => void;
	} = $props();

	let longitude = $state('');
	let latitude = $state('');
	const center = $derived(parseProjectCenter(longitude, latitude));
	const inputClass = 'w-full rounded-lg border border-ui-border-default bg-ui-bg-surface px-3 py-2 text-ui-text-primary';

	function select(point: ProjectCenter) {
		longitude = String(point.longitude);
		latitude = String(point.latitude);
	}

	function submit(event: SubmitEvent) {
		event.preventDefault();
		onCreate(new FormData(event.currentTarget as HTMLFormElement));
	}
</script>

<form method="POST" onsubmit={submit} class="grid gap-5">
	{#if errors && Object.keys(errors).length}
		<p role="alert" class="text-sm text-ui-error">Check the highlighted fields and try again.</p>
	{/if}
	<label class="grid gap-2 text-sm font-semibold">
		Project name
		<input name="name" type="text" required maxlength={MAX_PROJECT_NAME}
			aria-invalid={errors?.name ? 'true' : undefined} class={inputClass} />
		{#if errors?.name}<span class="text-ui-error">{errors.name}</span>{/if}
	</label>
	<label class="grid gap-2 text-sm font-semibold">
		Description <span class="sr-only">(optional)</span>
		<textarea name="description" rows="3" maxlength={MAX_PROJECT_DESCRIPTION} class={inputClass}
			aria-invalid={errors?.description ? 'true' : undefined}></textarea>
		{#if errors?.description}<span class="text-ui-error">{errors.description}</span>{/if}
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
					aria-invalid={errors?.latitude ? 'true' : undefined} class={inputClass} />
				{#if errors?.latitude}<span class="text-ui-error">{errors.latitude}</span>{/if}
			</label>
			<label class="grid gap-2 text-sm font-semibold">
				Longitude
				<input name="longitude" type="number" required step="any" min="-180" max="180"
					value={longitude} oninput={(event) => { longitude = event.currentTarget.value; }}
					aria-invalid={errors?.longitude ? 'true' : undefined} class={inputClass} />
				{#if errors?.longitude}<span class="text-ui-error">{errors.longitude}</span>{/if}
			</label>
		</div>
	</fieldset>

	<div class="flex flex-wrap items-center gap-4">
		<button type="submit" class="min-h-[44px] rounded-lg bg-ui-primary px-4 font-semibold text-ui-on-primary hover:bg-ui-primary-hover">Create project</button>
		<button type="button" onclick={onCancel} class="min-h-[44px] px-2 font-semibold text-ui-text-link hover:underline">Cancel</button>
	</div>
</form>
