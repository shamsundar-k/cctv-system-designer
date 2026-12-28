<script lang="ts">
	import { untrack } from 'svelte';
	import { doriLevels } from '#lib/camera-fov/dori.ts';
	import type { CameraDoriCoverage } from './camera-dori.ts';
	import { DEFAULT_DORI_THRESHOLDS, DORI_THRESHOLD_LIMITS, updateCameraDoriThresholds, validProjectDoriThresholds,
		type DoriThresholds, type ProjectCamera } from './project-design.ts';

	let { camera, dori, onUpdate, onApplyDoriToAll }: {
		camera: ProjectCamera;
		dori: CameraDoriCoverage | undefined;
		onUpdate: (camera: ProjectCamera) => void;
		onApplyDoriToAll: (thresholds: DoriThresholds) => void;
	} = $props();
	let draft = $state<(number | undefined)[]>(untrack(() => [...camera.doriThresholds]));
	const valid = $derived(validProjectDoriThresholds(draft));
	const metres = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });

	function commitThresholds() {
		const updated = updateCameraDoriThresholds(camera, draft);
		if (updated && updated.doriThresholds.some((value, index) => value !== camera.doriThresholds[index])) onUpdate(updated);
	}

	function updateThreshold(index: number, input: HTMLInputElement) {
		draft[index] = Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : undefined;
		commitThresholds();
	}

	function resetThresholds() {
		draft = [...DEFAULT_DORI_THRESHOLDS];
		commitThresholds();
	}

	function applyToAll() {
		if (validProjectDoriThresholds(draft)) onApplyDoriToAll([...draft]);
	}

	function formatReach(distance: number | null | undefined) {
		if (distance === null || distance === undefined) return '—';
		return `${metres.format(Math.abs(distance))} m${distance < -0.005 ? ' behind' : ''}`;
	}
</script>

<section aria-labelledby="camera-dori-title" class="grid min-w-0 gap-2.5 border-t border-ui-border-subtle pt-3">
	<div class="flex items-center justify-between gap-2">
		<h3 id="camera-dori-title" class="text-sm font-bold">DORI</h3>
		<button type="button" class="cursor-pointer rounded px-1.5 py-1 text-xs font-semibold text-ui-text-link hover:bg-ui-interactive-hover"
			onclick={resetThresholds}>Reset thresholds</button>
	</div>
	<table class="w-full table-fixed text-xs tabular-nums">
		<thead class="text-ui-text-secondary">
			<tr class="border-b border-ui-border-subtle">
				<th scope="col" class="w-[39%] pb-1 text-left font-semibold">Level</th>
				<th scope="col" class="w-[34%] pb-1 text-left font-semibold">px/m</th>
				<th scope="col" class="pb-1 pl-1.5 text-right font-semibold">Reach</th>
			</tr>
		</thead>
		<tbody>
			{#each doriLevels as level, index (level.name)}
				<tr class="border-b border-ui-border-subtle last:border-b-0">
					<th scope="row" class="py-1.5 pr-1 text-left font-semibold">
						<span class="flex items-center gap-1"><span aria-hidden="true" class="size-2.5 shrink-0 rounded-sm" style:background={`var(--color-${level.color})`}></span>{level.name}</span>
					</th>
					<td class="py-1.5">
						<input type="number" min={DORI_THRESHOLD_LIMITS.min} max={DORI_THRESHOLD_LIMITS.max} step={DORI_THRESHOLD_LIMITS.step}
							value={draft[index] ?? ''} required aria-label={`${level.name} threshold (px/m)`} aria-invalid={!valid}
							class="w-full min-w-0 rounded-md border border-ui-border-default bg-ui-bg-surface px-1.5 py-1.5 text-xs aria-invalid:border-ui-error"
							oninput={(event) => updateThreshold(index, event.currentTarget)} />
					</td>
					<td class="py-1.5 pl-1.5 text-right font-semibold text-ui-text-secondary">{formatReach(dori?.status === 'ok' ? dori.zones[index].distance : null)}</td>
				</tr>
			{/each}
		</tbody>
	</table>
	{#if !valid}
		<p role="alert" class="text-xs text-ui-error">Enter positive thresholds in strictly descending order, with up to three decimal places. Coverage uses the last valid values.</p>
	{:else if dori?.status === 'invalid-resolution'}
		<p role="status" class="text-xs text-ui-text-secondary">DORI requires a catalog camera with valid horizontal resolution.</p>
	{:else if dori?.status === 'ok' && dori.zones.every(zone => zone.distance === null)}
		<p role="status" class="text-xs text-ui-text-secondary">No DORI threshold is reached within the ground footprint.</p>
	{/if}
	<button type="button" disabled={!valid} onclick={applyToAll}
		class="rounded-md border border-ui-border-default px-2.5 py-1.5 text-xs font-semibold text-ui-text-link enabled:cursor-pointer enabled:hover:bg-ui-interactive-hover disabled:text-ui-disabled-text">Apply thresholds to all cameras</button>
	<p class="text-xs text-ui-text-secondary">Estimated reach along the camera bearing. Values use the recording width on level ground.</p>
</section>
