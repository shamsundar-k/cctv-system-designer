<script lang="ts">
	import type {Appearance} from './project-design.ts';
	let {style, icon, change}: {style?:Appearance; icon?:string; change:(s:Appearance)=>void} = $props();
</script>
<div class="mb-3 flex flex-wrap items-center gap-3 text-xs">
	<label class="flex items-center gap-2">Color
		<input type="color" value={style?.color ?? '#0284c7'} onchange={e=>change({...style,color:e.currentTarget.value})} />
	</label>
	{#if icon}
		<select aria-label="Map icon" class="rounded bg-ui-bg-surface p-1" value={style?.icon ?? icon}
			onchange={e=>change({...style,icon:e.currentTarget.value})}>
			<option value="pin">Pin</option><option value="dot">Dot</option><option value="square">Square</option>
		</select>
	{/if}
	<button class="text-ui-text-link" onclick={()=>change(null)}>Reset style</button>
</div>
