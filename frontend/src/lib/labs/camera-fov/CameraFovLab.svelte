<script lang="ts">
	import FovPlot from './FovPlot.svelte';
	import FovScene from './FovScene.svelte';
	import type { FovCorner } from './camera-fov';
	import { anglesAtFocalLength, type Lens } from '#lib/cameras/optics.ts';
	import { sampleLens } from './sample-lens';
	import { hasValidInputs, isValidInput, limits, projectFov, sampleSettings, type FovInputs } from './geometry';

	const optics = [
		{ key: 'horizontalFov', label: 'Horizontal FOV (°)' },
		{ key: 'verticalFov', label: 'Vertical FOV (°)' }
	] as const;
	const installation: { key: keyof FovInputs; label: string; help?: string }[] = [
		{ key: 'height', label: 'Installation height (m)' },
		{ key: 'targetDistance', label: 'Target distance (m)', help: 'Horizontal distance to the centre of the view on level ground.' },
		{ key: 'direction', label: 'Bearing (°)', help: 'Clockwise from north (+Y). 90° points east (+X).' }
	];
	const cornerLabels: Record<FovCorner, string> = {
		topLeft: 'Top left',
		topRight: 'Top right',
		bottomRight: 'Bottom right',
		bottomLeft: 'Bottom left'
	};

	let { lenses, catalogUnavailable }: { lenses: Lens[]; catalogUnavailable: boolean } = $props();
	let inputs: FovInputs = $state({ ...sampleSettings });
	let lensId = $state(sampleLens.id);
	let focalLength = $state(sampleLens.minFocal);
	let view = $state<'3d' | '2d'>('3d');
	const lens: Lens | undefined = $derived(lensId === sampleLens.id ? sampleLens : lenses.find(({ id }) => id === lensId));
	const angles = $derived(lens ? anglesAtFocalLength(lens, focalLength) : null);
	const settings = $derived({ ...inputs, ...angles });
	const preview = $derived((!lens || angles) && hasValidInputs(settings, angles !== null) ? projectFov(settings) : null);
	const metres = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
	const opticsNumber = new Intl.NumberFormat('en', { maximumFractionDigits: 3 });
	const viewButton = 'min-h-9 rounded-md px-3 text-sm font-semibold hover:bg-ui-interactive-hover aria-pressed:bg-ui-selected-bg aria-pressed:text-ui-text-primary';

	function selectLens(id: string) {
		lensId = id;
		const selected = id === sampleLens.id ? sampleLens : lenses.find((item) => item.id === id);
		if (selected) focalLength = selected.minFocal;
	}

	function resetSample() {
		inputs = { ...sampleSettings };
		selectLens(sampleLens.id);
	}

	function formatHit(distance: number | null) {
		if (distance === null) return 'No ground hit';
		return `${metres.format(distance)} m`;
	}

	function formatCoordinate(offset: number) {
		return metres.format(Math.abs(offset) < 0.005 ? 0 : offset);
	}
</script>

{#snippet field(key: keyof FovInputs, label: string, help?: string)}
	{@const [min, max] = limits[key]}
	{@const invalid = !isValidInput(key, inputs[key])}
	<div class="grid gap-1.5">
		<label for="fov-{key}" class="text-sm font-semibold">{label}</label>
		<input
			id="fov-{key}"
			class="w-full rounded-md border border-ui-border-default bg-ui-bg-surface px-2.5 py-2 text-sm tabular-nums aria-invalid:border-ui-error"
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
				{max === undefined ? `Enter a distance of ${min} m or more.` : `Enter a value from ${min} to ${max}.`}
			</p>
		{:else if help}
			<p id="fov-{key}-help" class="text-xs text-ui-text-secondary">{help}</p>
		{/if}
	</div>
{/snippet}

<header class="mb-6">
	<a href="/admin/lab" class="rounded-sm text-sm font-bold text-ui-text-primary hover:underline">← Development labs</a>
	<h1 class="mt-3 font-serif text-4xl font-bold">Camera FOV</h1>
	<p class="mt-2 text-sm text-ui-text-secondary">Preview a camera’s field of view over flat ground in local Cartesian metres.</p>
</header>

<div class="workspace grid items-start gap-4">
	<section class="rounded-lg border border-ui-border-default bg-ui-bg-elevated" aria-labelledby="fov-settings">
		<div class="flex flex-wrap items-center justify-between gap-2 border-b border-ui-border-subtle px-4 py-3">
			<h2 id="fov-settings" class="text-sm font-bold">Camera settings</h2>
			<button
				type="button"
				class="min-h-8 cursor-pointer rounded-md border border-ui-border-default px-2 text-xs font-semibold hover:bg-ui-interactive-hover"
				onclick={resetSample}
			>Reset sample</button>
		</div>
		<div class="grid gap-4 px-4 py-4">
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
								Horizontal and vertical angles are estimated separately from the listed wide and tele values.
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
			<fieldset class="installation grid min-w-0 gap-3">
				<legend class="mb-2 text-xs font-bold text-ui-text-secondary">Installation</legend>
				{#each installation as { key, label, help } (key)}
					<div class:direction={key === 'direction'}>
						{@render field(key, label, help)}
					</div>
				{/each}
				{#if preview}
					<p class="col-span-full text-xs text-ui-text-secondary">
						Calculated tilt <output for="fov-height fov-targetDistance" class="font-semibold tabular-nums">{metres.format(preview.optics.tiltDownDeg)}° down</output>
					</p>
				{/if}
			</fieldset>
			<div class="border-t border-ui-border-subtle pt-3">
				{@render field('previewLimit', 'Preview limit (m)', 'Maximum horizontal distance from the camera to any footprint corner.')}
			</div>
		</div>
	</section>

	<section class="min-w-0" aria-labelledby="fov-preview">
		<div class="mb-3 flex flex-wrap items-start justify-between gap-3">
			<div>
				<h2 id="fov-preview" class="text-lg font-bold">Coverage preview</h2>
				<p class="text-sm text-ui-text-secondary">Approximate pinhole projection over level ground with no obstructions.</p>
			</div>
			<div class="flex gap-1 rounded-lg border border-ui-border-default bg-ui-bg-elevated p-1" role="group" aria-label="Coverage view">
				<button type="button" class={viewButton} aria-pressed={view === '3d'} onclick={() => view = '3d'}>3D view</button>
				<button type="button" class={viewButton} aria-pressed={view === '2d'} onclick={() => view = '2d'}>2D plots</button>
			</div>
		</div>

		<div role="status" class="empty:hidden">
			{#if !preview}
				<p class="mb-3 rounded-md border border-ui-border-default bg-ui-bg-elevated px-4 py-3 text-sm">Enter valid values to display the preview.</p>
			{:else if preview.footprint.status === 'horizon'}
				<p class="mb-3 rounded-md bg-ui-warning-bg px-4 py-3 text-sm">The {cornerLabels[preview.footprint.corner].toLowerCase()} ray is near or above the horizon. Reduce the target distance to show the footprint.</p>
			{:else if preview.footprint.status === 'beyond-preview-limit'}
				<p class="mb-3 rounded-md bg-ui-warning-bg px-4 py-3 text-sm">The {cornerLabels[preview.footprint.corner].toLowerCase()} corner exceeds the {inputs.previewLimit} m preview limit. Increase the limit or reduce the target distance.</p>
			{/if}
		</div>

		{#if preview?.footprint.status === 'ok'}
			<dl class="summary mb-3 grid overflow-hidden rounded-lg border border-ui-border-default bg-ui-bg-elevated">
				<div class="px-4 py-3">
					<dt class="text-xs font-semibold text-ui-text-secondary">Near ground edge</dt>
					<dd class="mt-1 font-bold tabular-nums">{formatHit(preview.near)}</dd>
				</div>
				<div class="px-4 py-3">
					<dt class="text-xs font-semibold text-ui-text-secondary">Target distance</dt>
					<dd class="mt-1 font-bold tabular-nums">{formatHit(preview.aim)}</dd>
				</div>
				<div class="px-4 py-3">
					<dt class="text-xs font-semibold text-ui-text-secondary">Far ground edge</dt>
					<dd class="mt-1 font-bold tabular-nums">{formatHit(preview.far)}</dd>
				</div>
			</dl>
		{/if}

		{#if view === '3d'}
			<FovScene model={preview} onShowPlots={() => view = '2d'} />
		{:else if preview}
			<div class="plots grid gap-3">
				<FovPlot
					plot={preview.plan}
					view="plan"
					description={`The camera is at the origin with a bearing of ${inputs.direction} degrees clockwise from north. ${preview.footprint.status === 'ok' ? 'The shaded ground footprint joins the four projected image corners.' : 'The ground footprint is hidden.'}`}
				/>
				<FovPlot
					plot={preview.profile}
					view="profile"
					description={`The vertical field of view of a camera ${inputs.height} metres above the ground, aimed at a ground target ${metres.format(preview.aim)} metres away.`}
				/>
			</div>
		{/if}

		{#if preview}
			<ul class="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-ui-text-secondary" aria-label="Plot legend">
				<li class="flex items-center gap-2"><span class="size-2.5 rounded-full border-2 border-ui-warning" aria-hidden="true"></span> Camera</li>
				<li class="flex items-center gap-2"><span class="w-4 border-t-2 border-dashed border-ui-warning" aria-hidden="true"></span> Optical axis</li>
				<li class="flex items-center gap-2"><span class="h-2.5 w-4 rounded-xs border border-ui-selected-border bg-ui-selected-bg" aria-hidden="true"></span> Field of view</li>
			</ul>
			{#if preview.footprint.status === 'ok'}
				<p class="mt-2 text-xs text-ui-text-secondary">Near, target, and far distances are measured along the viewing direction. Negative distances are behind the camera.</p>
				<details class="mt-3 rounded-lg border border-ui-border-default bg-ui-bg-elevated">
					<summary class="cursor-pointer rounded-lg px-4 py-3 text-sm font-semibold">Ground corner coordinates</summary>
					<table aria-label="Cartesian ground offsets from the camera" class="w-full border-collapse text-sm tabular-nums">
						<caption class="px-4 pb-3 text-left text-xs text-ui-text-secondary">Camera ground position (0, 0). X is east and Y is north.</caption>
						<thead class="text-ui-text-secondary">
							<tr class="border-t border-ui-border-subtle">
								<th scope="col" class="px-4 py-2 text-left">Image corner</th>
								<th scope="col" class="px-4 py-2 text-right">(x, y) in metres</th>
							</tr>
						</thead>
						<tbody>
							{#each preview.footprint.vertices as vertex (vertex.corner)}
								<tr class="border-t border-ui-border-subtle">
									<th scope="row" class="px-4 py-2 text-left font-normal">{cornerLabels[vertex.corner]}</th>
									<td class="px-4 py-2 text-right">({formatCoordinate(vertex.eastM)}, {formatCoordinate(vertex.northM)})</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</details>
			{/if}
		{/if}
	</section>
</div>

<style>
	.summary { grid-template-columns: repeat(3, minmax(0, 1fr)); }
	.summary > div + div { border-inline-start: 1px solid var(--color-border-subtle); }
	@media (max-width: 450px) {
		.summary > div { padding-inline: .625rem; }
		.summary dd { font-size: .875rem; overflow-wrap: anywhere; }
	}
	@media (min-width: 700px) {
		.plots { grid-template-columns: repeat(2, minmax(0, 1fr)); }
	}
	@media (width < 1000px) {
		.optics, .installation { grid-template-columns: repeat(2, minmax(0, 1fr)); }
		.direction { grid-column: 1 / -1; }
	}
	@media (min-width: 1000px) {
		.workspace { grid-template-columns: 16rem minmax(0, 1fr); }
	}
</style>
