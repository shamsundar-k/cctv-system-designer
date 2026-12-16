<script lang="ts">
	import type { InventoryItem } from './inventory';
	import { formatDistance, measurePath } from './measurements';

	let { element, canEditPolygon, directionPreview, showCoverage, onName, onDirectionPreview, onDirection, onCoverage, onKeep }: {
		element: InventoryItem | undefined;
		canEditPolygon: boolean;
		directionPreview: number | null;
		showCoverage: boolean;
		onName: (name: string) => void;
		onDirectionPreview: (direction: number) => void;
		onDirection: (direction: number) => void;
		onCoverage: (visible: boolean) => void;
		onKeep: (id: number) => void;
	} = $props();
</script>

{#if element}
	{#key element.id}
		<div class="grid gap-4">
			{#if element.type === 'measurement'}
				{@const lengths = measurePath(element.points)}
				<div>
					<h3 class="text-sm font-bold">{element.name}</h3>
					<p class="text-xs text-ui-text-secondary">{element.temporary ? 'Temporary' : 'Lab project'} · {element.mode === 'distance' ? 'Two-point distance' : 'Multi-point path'}</p>
				</div>
				<p class="text-sm font-semibold">Total {formatDistance(lengths.reduce((sum, length) => sum + length, 0))}</p>
				{#if lengths.length > 1}<ol aria-label="Segment lengths" class="list-decimal pl-5 text-sm tabular-nums">{#each lengths as length}<li>{formatDistance(length)}</li>{/each}</ol>{/if}
				{#if element.temporary}
					{@const id = element.measurementId}
					<button type="button" class="cursor-pointer rounded-md border border-ui-border-default px-2 py-1.5 text-sm font-semibold hover:bg-ui-interactive-hover" onclick={() => onKeep(id)}>Keep in project</button>
				{/if}
			{:else}
			<label class="grid gap-1.5 text-sm font-semibold">
				{element.type === 'camera' ? 'Camera name' : element.type === 'line' ? 'Line name' : 'Polygon name'}
				<input
					class="w-full rounded-md border border-ui-border-default bg-ui-bg-surface px-2.5 py-2 text-sm font-normal"
					type="text"
					value={element.name}
					onkeydown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }}
					onchange={(event) => {
						const name = event.currentTarget.value.trim() || element.name;
						event.currentTarget.value = name;
						onName(name);
					}}
				/>
			</label>
			{/if}
			{#if canEditPolygon}<p class="text-xs text-ui-text-secondary">Drag a corner handle to reshape the polygon. Drag inside to move it. Press Esc during a drag to cancel.</p>{/if}
			{#if element.type === 'camera'}
				<label class="grid gap-1.5 text-sm font-semibold">
					<span class="flex items-center justify-between gap-2">Direction <span class="font-normal text-ui-text-secondary tabular-nums">{directionPreview ?? element.direction}°</span></span>
					<input
						class="w-full cursor-pointer accent-ui-primary"
						type="range"
						min="0"
						max="359"
						value={directionPreview ?? element.direction}
						oninput={(event) => onDirectionPreview(event.currentTarget.valueAsNumber)}
						onchange={(event) => onDirection(event.currentTarget.valueAsNumber)}
					/>
				</label>
				<label class="flex cursor-pointer items-center justify-between gap-2 border-t border-ui-border-subtle pt-3 text-sm font-semibold">
					Show coverage
					<input type="checkbox" class="size-4 cursor-pointer accent-ui-primary" checked={showCoverage} onchange={(event) => onCoverage(event.currentTarget.checked)} />
				</label>
			{/if}
		</div>
	{/key}
{:else}
	<p class="text-sm text-ui-text-secondary">Select an element to view its properties.</p>
{/if}
