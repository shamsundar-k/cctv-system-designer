<script lang="ts">
	import FovScene from './FovScene.svelte';
	import { anglesAtFocalLength, type Lens } from '#lib/cameras/optics.ts';
	import { sampleLens } from './sample-lens';
	import { framingCoverage, hasValidInputs, isValidInput, limits, minimumTarget, projectFov, sampleSettings, type FovInputs } from './geometry';

	const optics = [
		{ key: 'horizontalFov', label: 'Horizontal FOV (°)' },
		{ key: 'verticalFov', label: 'Vertical FOV (°)' }
	] as const;
	const installation: { key: keyof FovInputs; label: string; help?: string }[] = [
		{ key: 'height', label: 'Installation height (m)' },
		{ key: 'targetDistance', label: 'Target distance (m)', help: 'Horizontal distance from the mount to the centre of the far ground edge. Zoom keeps this distance fixed.' },
		{ key: 'direction', label: 'Bearing (°)', help: 'Clockwise from north (+Y). 90° points east (+X).' }
	];

	let { lenses, catalogUnavailable }: { lenses: Lens[]; catalogUnavailable: boolean } = $props();
	let settingsOpen = $state(true);
	let inputs: FovInputs = $state({ ...sampleSettings });
	let lensId = $state(sampleLens.id);
	let focalLength = $state(sampleLens.minFocal);
	const lens: Lens | undefined = $derived(lensId === sampleLens.id ? sampleLens : lenses.find(({ id }) => id === lensId));
	const angles = $derived(lens ? anglesAtFocalLength(lens, focalLength) : null);
	const settings = $derived({ ...inputs, ...angles });
	const preview = $derived((!lens || angles) && hasValidInputs(settings, angles !== null) ? projectFov(settings) : null);
	const framing = $derived.by(() => {
		const wide = lens && anglesAtFocalLength(lens, lens.minFocal);
		const reference = { ...inputs, ...wide };
		return hasValidInputs(reference, !!wide) ? framingCoverage(reference) : null;
	});
	const metres = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
	const opticsNumber = new Intl.NumberFormat('en', { maximumFractionDigits: 3 });
	const minimum = $derived(hasValidInputs(settings, angles !== null) ? minimumTarget(settings.height, settings.verticalFov) : null);
	const minimumFormat = new Intl.NumberFormat('en', { maximumFractionDigits: 3, roundingMode: 'ceil' });

	function selectLens(id: string) {
		lensId = id;
		const selected = id === sampleLens.id ? sampleLens : lenses.find((item) => item.id === id);
		if (selected) focalLength = selected.minFocal;
	}

	function resetSample() {
		inputs = { ...sampleSettings };
		selectLens(sampleLens.id);
	}
</script>

{#snippet field(key: keyof FovInputs, label: string, help?: string)}
	{@const [min, max] = limits[key]}
	{@const invalid = !isValidInput(key, inputs[key])}
	<div class="grid min-w-0 gap-1.5">
		<label for="fov-{key}" class="text-sm font-semibold">{label}</label>
		<input
			id="fov-{key}"
			class="w-full min-w-0 rounded-md border border-ui-border-default bg-ui-bg-surface px-2.5 py-2 text-sm tabular-nums aria-invalid:border-ui-error"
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
				{max === undefined ? `Enter a distance greater than zero.` : `Enter a value from ${min} to ${max}.`}
			</p>
		{:else if help}
			<p id="fov-{key}-help" class="text-xs text-ui-text-secondary">{help}</p>
		{/if}
	</div>
{/snippet}

<header class="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1">
	<a href="/admin/lab" class="text-sm font-bold hover:underline">← Development labs</a>
	<h1 class="font-serif text-2xl font-bold">Camera FOV</h1>
	<p class="text-sm text-ui-text-secondary">Estimated coverage on level ground without obstructions.</p>
</header>

{#snippet panel()}
	<section class="pointer-events-auto flex min-h-0 min-w-0 flex-col overflow-hidden rounded-lg border border-ui-border-default bg-ui-bg-elevated shadow-md" aria-labelledby="fov-settings">
		<div class="flex flex-wrap items-center justify-between gap-1 px-2 py-1" class:border-b={settingsOpen} class:border-ui-border-subtle={settingsOpen}>
			<h2 id="fov-settings">
				<button type="button" aria-expanded={settingsOpen} aria-controls="camera-fields"
					class="flex min-h-9 items-center gap-2 rounded-md px-2 text-sm font-bold hover:bg-ui-interactive-hover"
					onclick={() => settingsOpen = !settingsOpen}>
					<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
						<path d={settingsOpen ? 'M3 10l5-5 5 5' : 'M3 6l5 5 5-5'} />
					</svg>
					Camera settings
				</button>
			</h2>
			{#if settingsOpen}
				<button type="button" class="min-h-8 rounded-md border border-ui-border-default px-2 text-xs font-semibold hover:bg-ui-interactive-hover"
					onclick={resetSample}>Reset sample</button>
			{/if}
		</div>
		<div id="camera-fields" hidden={!settingsOpen} class="min-h-0 overflow-y-auto overscroll-contain p-3">
			<fieldset class="optics grid min-w-0 gap-3">
				<legend class="mb-2 text-xs font-bold text-ui-text-secondary">Optics</legend>
				<div class="col-span-full grid gap-1.5">
					<label for="camera-lens" class="text-sm font-semibold">Camera model</label>
					<select id="camera-lens" value={lensId} onchange={(event) => selectLens(event.currentTarget.value)}
						class="w-full min-w-0 rounded-md border border-ui-border-default bg-ui-bg-surface px-2.5 py-2 text-sm">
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
							class="min-h-6 w-full cursor-pointer accent-ui-primary disabled:cursor-default" />
						{#if lens.minFocal !== lens.maxFocal}
							<div class="flex justify-between gap-2 text-xs text-ui-text-secondary tabular-nums" aria-hidden="true">
								<span>{opticsNumber.format(lens.minFocal)} mm</span><span>{opticsNumber.format(lens.maxFocal)} mm</span>
							</div>
						{/if}
						<p id="focal-description" class="text-xs text-ui-text-secondary">
							{#if lens.minFocal === lens.maxFocal}
								Fixed focal length. The preview uses the catalog FOV angles.
							{:else}
								Zoom endpoints use the listed angles. Intermediate angles are estimates.
							{/if}
						</p>
					</div>
					{#if angles}
						<dl class="col-span-full grid grid-cols-2 gap-2 rounded-md bg-ui-bg-subtle px-3 py-2 text-sm tabular-nums">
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
			<fieldset class="installation mt-3 grid min-w-0 gap-3">
				<legend class="mb-2 text-xs font-bold text-ui-text-secondary">Installation</legend>
				{#each installation as { key, label, help } (key)}
					<div class:direction={key === 'direction'}>
						{@render field(key, label, help)}
					</div>
				{/each}
			</fieldset>
		</div>
	</section>
{/snippet}

<FovScene model={preview} framing={framing ?? preview} {panel} />

{#if preview}
	<dl aria-label="Ground coverage" class="metrics mt-3 grid gap-px overflow-hidden rounded-lg border border-ui-border-default bg-ui-border-subtle tabular-nums">
		{#each [
			['Near distance', metres.format(Math.abs(preview.near)) + (preview.near < -0.005 ? ' m behind mount' : ' m')],
			['Far distance', metres.format(preview.far) + ' m'],
			['Near width', metres.format(preview.nearWidth) + ' m'],
			['Far width', metres.format(preview.farWidth) + ' m'],
			['Camera tilt', metres.format(preview.optics.tiltDownDeg) + '° down']
		] as row (row[0])}
			<div class="bg-ui-bg-elevated px-3 py-2">
				<dt class="text-xs text-ui-text-secondary">{row[0]}</dt>
				<dd class="text-sm font-bold wrap-anywhere">{row[1]}</dd>
			</div>
		{/each}
	</dl>
{:else}
	<p role="status" class="rounded-md border border-ui-border-default bg-ui-bg-elevated px-4 py-3 text-sm">
		{#if lens && !angles}
			Lens data is unavailable for this setting. Choose another focal length or enter manual angles.
		{:else if minimum === null}
			Enter valid values to calculate coverage.
		{:else if settings.targetDistance !== undefined && settings.targetDistance < minimum}
			This target would require a tilt beyond 90°. Set the target distance to at least {minimumFormat.format(minimum)} m, lower the camera or narrow the vertical field of view.
		{:else}
			The upper rays are too close to the horizon for a reliable projection. Reduce the target distance.
		{/if}
	</p>
{/if}

<style>
	.metrics { grid-template-columns: repeat(5, minmax(0, 1fr)); }
	@media (width < 700px) {
		.metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
		.metrics > :last-child { grid-column: 1 / -1; }
	}
	@media (min-width: 420px) {
		.optics, .installation { grid-template-columns: repeat(2, minmax(0, 1fr)); }
		.direction { grid-column: 1 / -1; }
	}
</style>
