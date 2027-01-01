<script lang="ts">

	import { doriLevels } from '#lib/camera-fov/dori.ts';
	import type { CameraDoriCoverage } from './camera-dori.ts';
	import type { ProjectCamera } from './project-design.ts';
	let { camera, dori }: {camera:ProjectCamera; dori:CameraDoriCoverage|undefined} = $props();
	const metres = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });

	function formatReach(distance: number | null | undefined) {
		if (distance === null || distance === undefined) return '—';
		return `${metres.format(Math.abs(distance))} m${distance < -0.005 ? ' behind' : ''}`;
	}
</script>

<section aria-labelledby="camera-dori-title" class="grid min-w-0 gap-2.5 border-t border-ui-border-subtle pt-3">
	<div class="flex items-center justify-between gap-2">
		<h3 id="camera-dori-title" class="text-sm font-bold">DORI</h3>
		<span class="text-xs">Set in project settings</span>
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
						{camera.doriThresholds[index]}
					</td>
					<td class="py-1.5 pl-1.5 text-right font-semibold text-ui-text-secondary">{formatReach(dori?.status === 'ok' ? dori.zones[index].distance : null)}</td>
				</tr>
			{/each}
		</tbody>
	</table>
	{#if dori?.status === 'invalid-resolution'}
		<p role="status" class="text-xs text-ui-text-secondary">DORI requires a catalog camera with valid horizontal resolution.</p>
	{:else if dori?.status === 'ok' && dori.zones.every(zone => zone.distance === null)}
		<p role="status" class="text-xs text-ui-text-secondary">No DORI threshold is reached within the ground footprint.</p>
	{/if}
	<p class="text-xs text-ui-text-secondary">Estimated reach along the camera bearing. Values use the recording width on level ground.</p>
</section>
