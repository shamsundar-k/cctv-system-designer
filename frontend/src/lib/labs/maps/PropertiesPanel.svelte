<script lang="ts">
	import type { MapElement } from './mock-project';

	let { element, directionPreview, showCoverage, onName, onDirectionPreview, onDirection, onCoverage }: {
		element: MapElement | undefined;
		directionPreview: number | null;
		showCoverage: boolean;
		onName: (name: string) => void;
		onDirectionPreview: (direction: number) => void;
		onDirection: (direction: number) => void;
		onCoverage: (visible: boolean) => void;
	} = $props();
</script>

{#if element}
	{#key element.id}
		<div class="grid gap-4">
			<label class="grid gap-1.5 text-sm font-semibold">
				{element.type === 'camera' ? 'Camera name' : 'Zone name'}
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
	<p class="text-sm text-ui-text-secondary">Select a camera or zone on the map or in Elements to view its properties.</p>
{/if}
