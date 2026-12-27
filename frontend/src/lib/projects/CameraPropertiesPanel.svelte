<script lang="ts">
	import { anglesAtFocalLength } from '#lib/cameras/optics.ts';
	import CameraNumberField from './CameraNumberField.svelte';
	import CameraDoriPanel from './CameraDoriPanel.svelte';
	import type { CameraCoverage } from './camera-coverage.ts';
	import type { CameraDoriCoverage } from './camera-dori.ts';
	import { cameraNumberLimits, cameraTiltDown, changeCameraAimMode, updateCameraNumber,
		type CameraNumberField as NumberField, type ProjectCamera, type ProjectCameraModel } from './project-design.ts';

	let { camera, model, coverage, dori, coverageVisible, onCoverageVisibility, onUpdate, onChangeModel }: {
		camera: ProjectCamera;
		model: ProjectCameraModel | undefined;
		coverage: CameraCoverage | undefined;
		dori: CameraDoriCoverage | undefined;
		coverageVisible: boolean;
		onCoverageVisibility: (visible: boolean) => void;
		onUpdate: (camera: ProjectCamera) => void;
		onChangeModel: () => void;
	} = $props();

	const angles = $derived(model ? anglesAtFocalLength(model, camera.focalLength) : null);
	const tilt = $derived(cameraTiltDown(camera, angles?.verticalFov ?? NaN));
	const formatAngle = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
	const section = 'grid min-w-0 gap-3 border-t border-ui-border-subtle pt-3';
	const selectClass = 'w-full min-w-0 rounded-md border border-ui-border-default bg-ui-bg-surface px-2.5 py-1.5 text-sm font-normal';

	function rename(input: HTMLInputElement) {
		const name = input.value.trim();
		input.value = name || camera.name;
		if (name && name !== camera.name) onUpdate({ ...camera, name });
	}

	function editName(name: string) {
		if (name.trim() && name !== camera.name) onUpdate({ ...camera, name });
	}

	function updateNumber(field: NumberField, value: number) {
		const updated = updateCameraNumber(camera, field, value, model);
		if (!updated) return false;
		if (value !== camera[field]) onUpdate(updated);
		return true;
	}
</script>

{#snippet numberField(field: NumberField, label: string, value: number, sliderStep?: number)}
	{@const limits = cameraNumberLimits[field]}
	<CameraNumberField {label} {value} min={limits.min} max={limits.max} step={10 ** -limits.places}
		{sliderStep} onChange={(next) => updateNumber(field, next)} />
{/snippet}

<div class="grid gap-3">
	<label class="grid gap-1.5 text-sm font-semibold">Camera name
		<input type="text" value={camera.name} maxlength="100" required
			class="w-full rounded-md border border-ui-border-default bg-ui-bg-surface px-2.5 py-2 text-sm font-normal"
			oninput={(event) => editName(event.currentTarget.value)}
			onkeydown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }}
			onchange={(event) => rename(event.currentTarget)} />
	</label>
	<dl class="grid grid-cols-2 gap-2 rounded-md bg-ui-bg-subtle px-2.5 py-2 text-xs tabular-nums">
		<div><dt class="text-ui-text-secondary">Latitude</dt><dd class="font-semibold">{camera.position[1].toFixed(6)}</dd></div>
		<div><dt class="text-ui-text-secondary">Longitude</dt><dd class="font-semibold">{camera.position[0].toFixed(6)}</dd></div>
	</dl>
	<section aria-labelledby="camera-optics-title" class={section}>
		<h3 id="camera-optics-title" class="text-sm font-bold">Optics</h3>
		<div class="grid gap-1.5">
			<p class="text-xs font-semibold text-ui-text-secondary">Camera model</p>
			<p class="break-words text-sm font-semibold">{model?.label ?? 'Catalog model unavailable'}</p>
			{#if model && !model.active}<p class="text-xs text-ui-text-secondary">Inactive catalog model</p>{/if}
			<button type="button" class="cursor-pointer justify-self-start rounded-md border border-ui-border-default px-2.5 py-1.5 text-xs font-semibold text-ui-text-link hover:bg-ui-interactive-hover"
				onclick={onChangeModel}>Change model</button>
		</div>
		{#if model}
			{#key model.id}
				<CameraNumberField label="Focal length (mm)" value={camera.focalLength} min={model.minFocal} max={model.maxFocal}
					step={0.001} sliderStep={0.001} readOnly={model.minFocal === model.maxFocal}
					onChange={(next) => updateNumber('focalLength', next)} />
			{/key}
			<dl class="grid grid-cols-2 gap-2 rounded-md bg-ui-bg-subtle px-2.5 py-2 text-xs tabular-nums">
				<div class="col-span-2"><dt class="text-ui-text-secondary">Resolution</dt><dd class="font-semibold">{model.resolutionWidth ?? '—'} × {model.resolutionHeight ?? '—'} px</dd></div>
				<div><dt class="text-ui-text-secondary">Horizontal FOV</dt><dd class="font-semibold">{angles ? `${formatAngle.format(angles.horizontalFov)}°` : '—'}</dd></div>
				<div><dt class="text-ui-text-secondary">Vertical FOV</dt><dd class="font-semibold">{angles ? `${formatAngle.format(angles.verticalFov)}°` : '—'}</dd></div>
			</dl>
		{/if}
		{#if !angles}<p role="status" class="text-xs text-ui-error">Select a valid catalog model to calculate the field of view.</p>{/if}
	</section>
	<section aria-labelledby="camera-installation-title" class={section}>
		<h3 id="camera-installation-title" class="text-sm font-bold">Installation</h3>
		{@render numberField('mountHeight', 'Mount height (m)', camera.mountHeight)}
		{@render numberField('bearing', 'Bearing (°)', camera.bearing, 1)}
		<p class="-mt-2 text-xs text-ui-text-secondary">0° north · 90° east</p>
	</section>
	<section aria-labelledby="camera-aiming-title" class={section}>
		<h3 id="camera-aiming-title" class="text-sm font-bold">Aiming</h3>
		<label class="grid gap-1.5 text-xs font-semibold">Aiming mode
			<select value={camera.aimMode} class={selectClass} onchange={(event) => {
				const next = event.currentTarget.value === 'tilt' ? 'tilt' : 'target';
				onUpdate(changeCameraAimMode(camera, next, angles?.verticalFov ?? NaN));
			}}>
				<option value="target">Target</option>
				<option value="tilt">Direct tilt</option>
			</select>
		</label>
		{@render numberField('targetDistance', camera.aimMode === 'target' ? 'Target distance (m)' : 'Planning distance (m)', camera.targetDistance)}
		{#if camera.aimMode === 'target'}
			{@render numberField('targetHeight', 'Target height (m)', camera.targetHeight)}
			<dl class="rounded-md bg-ui-bg-subtle px-2.5 py-2 text-xs tabular-nums">
				<dt class="text-ui-text-secondary">Calculated tilt</dt>
				<dd class="font-semibold">{tilt === null ? '—' : `${formatAngle.format(tilt)}°`}</dd>
			</dl>
			{#if angles && tilt === null}<p role="status" class="text-xs text-ui-error">The target requires more than 90° of downward tilt. Adjust the distance or height.</p>{/if}
		{:else}
			{@render numberField('tiltDown', 'Tilt angle (°)', camera.tiltDown, 1)}
			<p class="-mt-2 text-xs text-ui-text-secondary">Positive down · negative up</p>
		{/if}
	</section>
	<section aria-labelledby="camera-coverage-title" class={section}>
		<h3 id="camera-coverage-title" class="text-sm font-bold">Coverage</h3>
		<label class="flex cursor-pointer items-center justify-between gap-2 text-sm font-semibold">
			Show camera coverage
			<input type="checkbox" class="size-4 cursor-pointer accent-ui-primary" checked={coverageVisible}
				onchange={(event) => onCoverageVisibility(event.currentTarget.checked)} />
		</label>
		{#if coverage?.status === 'no-ground'}
			<p role="status" class="text-xs text-ui-text-secondary">No ground coverage within the planning distance.</p>
		{:else if coverage?.status === 'outside-map'}
			<p role="status" class="text-xs text-ui-text-secondary">Coverage extends outside the supported map projection. Adjust the planning distance or aiming.</p>
		{:else if coverage?.status === 'invalid-aim'}
			<p role="status" class="text-xs text-ui-text-secondary">Adjust the aiming settings to display coverage.</p>
		{:else if coverage?.status === 'ok'}
			<p class="text-xs text-ui-text-secondary">Estimated footprint on level ground, without obstructions.</p>
		{/if}
	</section>
	<CameraDoriPanel {camera} {dori} {onUpdate} />
</div>
