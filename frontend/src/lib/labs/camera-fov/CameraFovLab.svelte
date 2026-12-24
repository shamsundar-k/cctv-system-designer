<script lang="ts">
	import { untrack } from 'svelte';
	import FovScene from './FovScene.svelte';
	import { anglesAtFocalLength } from '#lib/cameras/optics.ts';
	import { sampleLens, type FovCamera } from './sample-lens';
	import { doriLevels, doriZones, hasDoriBand, validThresholds, type DoriLevelName } from './dori';
	import { framingCoverage, hasValidInputs, isValidInput, limits, minimumTarget, projectFov, sampleSettings, type FovInputs } from './geometry';

	const optics = [
		{ key: 'horizontalFov', label: 'Horizontal FOV (°)' },
		{ key: 'verticalFov', label: 'Vertical FOV (°)' }
	] as const;
	const installation: { key: keyof FovInputs; label: string; help?: string }[] = [
		{ key: 'height', label: 'Mount height (m)' },
		{ key: 'targetDistance', label: 'Target distance (m)', help: 'Horizontal distance from the mount to the target.' },
		{ key: 'targetHeight', label: 'Target height (m)', help: 'Height at the top centre of the camera image. Set 0 to aim at the ground.' },
		{ key: 'direction', label: 'Bearing (°)', help: 'Clockwise from north (+Y). 90° points east (+X).' }
	];

	let { lenses, catalogUnavailable, publicTool = false, cameraId, unavailable = false }: {
		lenses: FovCamera[];
		catalogUnavailable: boolean;
		publicTool?: boolean;
		cameraId?: string;
		unavailable?: boolean;
	} = $props();
	// The route keys the simulator by the requested camera. Local edits last until navigation.
	const initialLens = untrack(() => lenses.find(item => item.id === cameraId) ?? sampleLens);
	let fullScreen = $state(false);
	let inputs: FovInputs = $state({ ...sampleSettings });
	let lensId = $state(initialLens.id);
	let focalLength = $state(initialLens.minFocal);
	let thresholds = $state<(number | undefined)[]>(doriLevels.map(level => level.pixelsPerMetre));
	let showDori = $state(true);
	let hoveredDori = $state<DoriLevelName | null>(null);
	let focusedDori = $state<DoriLevelName | null>(null);
	const thresholdsValid = $derived(validThresholds(thresholds));
	const lens = $derived(lensId === sampleLens.id ? sampleLens : lenses.find(({ id }) => id === lensId));
	const recordingWidth = $derived(lens && positivePixels(lens.resolutionWidth) ? lens.resolutionWidth : null);
	const angles = $derived(lens ? anglesAtFocalLength(lens, focalLength) : null);
	const settings = $derived({ ...inputs, ...angles });
	const preview = $derived((!lens || angles) && hasValidInputs(settings, angles !== null) ? projectFov(settings) : null);
	const framing = $derived.by(() => {
		const wide = lens && anglesAtFocalLength(lens, lens.minFocal);
		const reference = { ...inputs, ...wide };
		return hasValidInputs(reference, !!wide) ? framingCoverage(reference) : null;
	});
	const zones = $derived(preview?.groundVisible && recordingWidth !== null && validThresholds(thresholds)
		? doriZones(preview, recordingWidth, thresholds) : []);
	const highlightedDori = $derived(hoveredDori ?? focusedDori);
	$effect(() => {
		if (hoveredDori && !zones.some(zone => zone.level.name === hoveredDori && hasDoriBand(zone))) hoveredDori = null;
		if (focusedDori && !zones.some(zone => zone.level.name === focusedDori && hasDoriBand(zone))) focusedDori = null;
	});
	const pixelInput = 'w-full min-w-0 rounded-md border border-ui-border-default bg-ui-bg-surface px-2.5 py-1.5 text-sm tabular-nums';
	const metres = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
	const opticsNumber = new Intl.NumberFormat('en', { maximumFractionDigits: 3 });
	const minimum = $derived(hasValidInputs(settings, angles !== null) ? minimumTarget(settings.height, settings.verticalFov, settings.targetHeight) : null);
	const minimumFormat = new Intl.NumberFormat('en', { maximumFractionDigits: 3, roundingMode: 'ceil' });

	function selectLens(id: string) {
		lensId = id;
		const selected = id === sampleLens.id ? sampleLens : lenses.find((item) => item.id === id);
		if (selected) focalLength = selected.minFocal;
	}

	function resetSample() {
		inputs = { ...sampleSettings };
		selectLens(sampleLens.id);
		thresholds = doriLevels.map(level => level.pixelsPerMetre);
	}

	function positivePixels(value: number | null): value is number {
		return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
	}
</script>

{#snippet field(key: keyof FovInputs, label: string, help?: string)}
	{@const [min, max] = limits[key]}
	{@const invalid = !isValidInput(key, inputs[key])}
	<div class="grid min-w-0 gap-1.5">
		<label for="fov-{key}" class="text-xs font-semibold" title={help}>{label}</label>
		<input
			id="fov-{key}" title={help}
			class="w-full min-w-0 rounded-md border border-ui-border-default bg-ui-bg-surface px-2.5 py-1.5 text-sm tabular-nums aria-invalid:border-ui-error"
			type="number"
			{min}
			{max}
			step="any"
			required
			aria-invalid={invalid}
			aria-describedby={invalid ? `fov-${key}-error` : help ? `fov-${key}-help` : undefined}
			bind:value={inputs[key]}
		/>
		{#if invalid}
			<p id="fov-{key}-error" class="text-xs text-ui-error">
				{key === 'targetHeight' ? 'Enter a height of zero or more.' : max === undefined ? 'Enter a distance greater than zero.' : `Enter a value from ${min} to ${max}.`}
			</p>
		{:else if help}
			<p id="fov-{key}-help" class="sr-only">{help}</p>
		{/if}
	</div>
{/snippet}

<svelte:document onfullscreenchange={() => fullScreen = !!document.fullscreenElement} />
<header class="flex flex-wrap items-center gap-3 border-b border-ui-border-default bg-ui-bg-elevated px-4 py-2">
	{#if publicTool}
		<a href="/" class="flex items-center gap-2 font-bold hover:underline"><span class="brand-mark" aria-hidden="true"></span>CCTV Designer</a>
		<a href="/camera-catalog" class="font-semibold text-ui-text-link hover:underline">Camera Catalog</a>
	{:else}
		<a href="/admin/lab" class="flex items-center gap-3 font-bold hover:underline"><span class="brand-mark" aria-hidden="true"></span>Labs</a>
	{/if}
	<span class="text-ui-text-muted">/</span>
	<h1 class="text-lg font-bold tracking-tight">{publicTool ? '3D FOV Simulator' : 'Camera FOV'}</h1>
	<p class="hidden min-w-48 flex-1 border-l border-ui-border-default pl-4 text-xs text-ui-text-secondary md:block">Coverage and DORI estimates assume level ground and exclude obstructions, lighting and image quality.</p>
	<button type="button" class="ml-auto rounded-md border border-ui-accent px-3 py-1.5 text-xs font-semibold hover:bg-ui-interactive-hover"
		onclick={resetSample}>↺ Reset sample</button>
	<button type="button" class="rounded-md p-2 hover:bg-ui-interactive-hover" aria-label={fullScreen ? 'Exit full screen' : 'Full screen'}
		onclick={() => fullScreen ? document.exitFullscreen() : document.documentElement.requestFullscreen()}>
		<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
			<path d={fullScreen ? 'M2 7h5V2m6 0v5h5M2 13h5v5m6 0v-5h5' : 'M2 7V2h5m6 0h5v5M2 13v5h5m6 0h5v-5'} />
		</svg>
	</button>
</header>

{#snippet panel()}
	<section aria-label="Camera settings" class="p-3">
			<fieldset class="optics grid min-w-0 gap-2">
				<legend class="sr-only">Optics</legend>
				<div class="col-span-full grid gap-1">
					<label for="camera-lens" class="text-sm font-semibold">Camera model</label>
					<select id="camera-lens" value={lensId} onchange={(event) => selectLens(event.currentTarget.value)}
						class="w-full min-w-0 rounded-md border border-ui-border-default bg-ui-bg-surface px-2.5 py-1.5 text-sm">
						<option value={sampleLens.id}>{sampleLens.label}</option>
						<option value="manual">Manual angles</option>
						{#if lenses.length}
							<optgroup label="Active camera models">
								{#each lenses as item (item.id)}
									<option value={item.id}>{item.label}</option>
								{/each}
							</optgroup>
						{/if}
					</select>
					{#if recordingWidth === null}
						<p class="text-xs text-ui-text-secondary">
							{lens ? 'This camera model has no recording resolution for DORI estimates.' : 'Select a camera model to show DORI estimates.'}
						</p>
					{/if}
					{#if unavailable}
						<p role="status" class="text-sm text-ui-text-secondary">The requested camera is unavailable or lacks usable optics. Try the sample lens or manual angles.</p>
					{/if}
					{#if catalogUnavailable || !lenses.length}
						<p class="text-xs text-ui-text-secondary">{catalogUnavailable ? 'Camera catalog is temporarily unavailable.' : 'No active models have usable lens specifications.'}</p>
					{/if}
				</div>
				{#if lens}
					<div class="col-span-full grid gap-1.5">
						<div class="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm">
							<label for="focal-length" class="font-semibold">Focal length</label>
							<output for="focal-length" class="tabular-nums">{opticsNumber.format(focalLength)} mm</output>
						</div>
						<input id="focal-length" type="range" min={lens.minFocal} max={lens.maxFocal} step="0.001"
							bind:value={focalLength} disabled={lens.minFocal === lens.maxFocal}
							aria-describedby="focal-description" aria-valuetext={`${opticsNumber.format(focalLength)} millimetres`}
							class="min-h-5 w-full cursor-pointer accent-ui-primary disabled:cursor-default" />
						{#if lens.minFocal !== lens.maxFocal}
							<div class="flex justify-between gap-2 text-xs text-ui-text-secondary tabular-nums" aria-hidden="true">
								<span>{opticsNumber.format(lens.minFocal)} mm</span><span>{opticsNumber.format(lens.maxFocal)} mm</span>
							</div>
						{/if}
						<p id="focal-description" class="sr-only">
							{#if lens.minFocal === lens.maxFocal}
								Fixed focal length. The preview uses the catalog FOV angles.
							{:else}
								Zoom endpoints use the listed angles. Intermediate angles are estimates.
							{/if}
						</p>
					</div>
					{#if angles}
						<dl class="col-span-full grid grid-cols-2 gap-2 rounded-md bg-ui-bg-subtle px-3 py-1.5 text-sm tabular-nums">
							<div><dt class="text-xs text-ui-text-secondary">Horizontal FOV</dt><dd class="font-semibold">{opticsNumber.format(angles.horizontalFov)}°</dd></div>
							<div><dt class="text-xs text-ui-text-secondary">Vertical FOV</dt><dd class="font-semibold">{opticsNumber.format(angles.verticalFov)}°</dd></div>
						</dl>
					{/if}
				{:else}
					{#each optics as { key, label } (key)}
						{@render field(key, label)}
					{/each}
				{/if}
			</fieldset>
			<fieldset class="installation mt-2 grid min-w-0 gap-2">
				<legend class="mb-1 text-sm font-bold">Installation</legend>
				{#each installation as { key, label, help } (key)}
					<div>
						{@render field(key, label, help)}
					</div>
				{/each}
			</fieldset>
			<details class="mt-2 rounded-md border border-ui-border-subtle px-2.5 py-1.5">
				<summary class="cursor-pointer text-xs font-semibold">DORI thresholds (px/m)</summary>
				<div class="mt-2 grid grid-cols-2 gap-2">
					{#each doriLevels as level, index (level.name)}
						<label class="grid gap-1 text-xs">
							{level.name}
							<input type="number" min="0.01" step="any" required class={pixelInput} bind:value={thresholds[index]} />
						</label>
					{/each}
					{#if !thresholdsValid}
						<p class="col-span-full text-xs text-ui-error">Use positive thresholds in descending order from Identify to Detect.</p>
					{/if}
				</div>
			</details>
	</section>
{/snippet}

<FovScene model={preview} framing={framing ?? preview} {panel} {zones} {highlightedDori}
	{recordingWidth} bind:showDori {readings} />

{#snippet readings()}
{#if preview}
	<!-- svelte-ignore a11y_no_noninteractive_tabindex (Keyboard users need to scroll the readings on narrow screens.) -->
	<div role="region" aria-label="Ground coverage and estimated DORI distances" tabindex="0"
		class="overflow-x-auto border-t border-ui-border-default bg-ui-border-subtle">
	<dl class="metrics grid grid-cols-5 gap-px tabular-nums">
		{#each [
			['Near distance', preview.groundVisible ? metres.format(Math.abs(preview.near)) + (preview.near < -0.005 ? ' m behind mount' : ' m') : '—'],
			[preview.target.heightM > 0 ? 'Planning limit' : 'Far distance', metres.format(preview.far) + ' m'],
			['Near width', preview.groundVisible ? metres.format(preview.nearWidth) + ' m' : '—'],
			[preview.target.heightM > 0 ? 'Width at limit' : 'Far width', preview.groundVisible ? metres.format(preview.farWidth) + ' m' : '—'],
			['Camera tilt', metres.format(Math.abs(preview.optics.tiltDownDeg)) + (preview.optics.tiltDownDeg < 0 ? '° up' : '° down')]
		] as row (row[0])}
			<div class="bg-ui-bg-elevated px-2 py-2">
				<dt class="text-xs text-ui-text-secondary">{row[0]}</dt>
				<dd class="text-sm font-bold wrap-anywhere">{row[1]}</dd>
			</div>
		{/each}
		</dl>
	{#if zones.length}
	<dl class="metrics mt-px grid grid-cols-5 gap-px tabular-nums">
		<div class="flex items-center bg-ui-bg-subtle px-3 text-sm font-bold"><dt>Estimated DORI</dt><dd class="sr-only">Ground distances</dd></div>
		{#each [...zones].reverse() as zone (zone.level.name)}
			{@const name = zone.level.name}
			{@const hasBand = hasDoriBand(zone)}
			{@const distance = zone.distance === null ? '—' : metres.format(Math.abs(zone.distance)) + (zone.distance < -0.005 ? ' m behind mount' : ' m')}
			<div style:--zone={`var(--color-${zone.level.color})`} class={`zone relative px-2 py-2 ${highlightedDori === name ? 'bg-ui-bg-subtle' : 'bg-ui-bg-elevated'}`}>
				<dt class="text-xs text-ui-text-secondary">
					<button type="button" disabled={!hasBand}
						class="flex items-center gap-1 after:absolute after:inset-0 enabled:cursor-pointer focus-visible:underline"
						aria-label={`Highlight ${name} zone, ${distance}, ${zone.threshold} pixels per metre`}
						title={hasBand ? `${zone.threshold} px/m. Highlight ${name.toLowerCase()} zone` :
							zone.distance === null ? `${zone.threshold} px/m is outside the ground footprint` : 'Included in a higher-density zone'}
						onpointerenter={event => {
							if (hasBand && event.pointerType !== 'touch') hoveredDori = name;
						}}
						onpointerleave={() => { if (hoveredDori === name) hoveredDori = null; }}
						onfocus={() => { focusedDori = name; }}
						onblur={() => { if (focusedDori === name) focusedDori = null; }}
						onclick={event => event.currentTarget.focus({ preventScroll: true })}>
						<span aria-hidden="true" class="size-2 shrink-0 rounded-sm" style:background={`var(--color-${zone.level.color})`}></span>
						{name}
					</button>
				</dt>
				<dd class="text-sm font-bold">{distance}</dd>
			</div>
		{/each}
	</dl>
	{/if}
	</div>
{:else}
	<p role="status" class="rounded-md border border-ui-border-default bg-ui-bg-elevated px-4 py-3 text-sm">
		{#if lens && !angles}
			Lens data is unavailable for this setting. Choose another focal length or enter manual angles.
		{:else if minimum === null}
			Enter valid values to calculate coverage.
		{:else if settings.targetDistance !== undefined && settings.targetDistance < minimum}
			This target would require a tilt beyond 90°. Set the target distance to at least {minimumFormat.format(minimum)} m, lower the camera or narrow the vertical field of view.
		{:else}
			Check the camera angles and target position.
		{/if}
	</p>
{/if}

{/snippet}

<style>
	.brand-mark { width: 28px; height: 28px; }
	.metrics { min-width: 540px; }
	.metrics > div { padding-inline: clamp(8px, 1.5vw, 24px); }
	.zone { background: color-mix(in srgb, var(--zone) 8%, var(--color-bg-elevated)); }
	.zone:hover, .zone:focus-within { background: color-mix(in srgb, var(--zone) 17%, var(--color-bg-elevated)); }
	.optics, .installation { grid-template-columns: repeat(2, minmax(0, 1fr)); }
	.installation { border-top: 1px solid var(--color-border-subtle); padding-top: 3px; }
</style>
