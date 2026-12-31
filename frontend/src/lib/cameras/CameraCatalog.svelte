<script lang="ts">
	import type { Snippet } from 'svelte';
	import { catalogHref, catalogQuery, formatMeasurement, type CameraModelSummary } from './catalog';
	import type { CameraMake } from './fields';
	import { cameraPhotoHref } from './photo';
	import CameraPhoto from './CameraPhoto.svelte';

	let { models, makes, params, base, actions }: {
		models: CameraModelSummary[];
		makes: Pick<CameraMake, 'id' | 'name'>[];
		params: Pick<URLSearchParams, "get">;
		base: string;
		actions?: Snippet<[CameraModelSummary]>;
	} = $props();

	const query = $derived(catalogQuery(params, !!actions));
	const control = 'min-h-[42px] w-full rounded-lg border border-ui-border-default bg-ui-bg-surface px-3 text-ui-text-primary';
</script>

<form class="mb-5 flex flex-wrap items-end gap-3" method="GET" action={base}>
	<label class="grid min-w-0 flex-[2_1_220px] gap-1 text-sm font-semibold">
		Search models
		<input type="search" name="q" value={query.get('q') ?? ''} maxlength="200" placeholder="Model number or make" class={control} />
	</label>
	<label class="grid min-w-0 flex-[1_1_130px] gap-1 text-sm font-semibold">
		Make
		<select name="make" value={query.get('make') ?? ''} class={control}>
			<option value="">All makes</option>
			{#each makes as make (make.id)}<option value={make.id}>{make.name}</option>{/each}
		</select>
	</label>
	{#if actions}
		<label class="grid min-w-0 flex-[1_1_110px] gap-1 text-sm font-semibold">
			Status
			<select name="status" value={query.get('status') ?? ''} class={control}>
				<option value="">All statuses</option>
				<option value="active">Active</option>
				<option value="inactive">Inactive</option>
			</select>
		</label>
	{/if}
	<button class="min-h-[42px] cursor-pointer rounded-lg border border-ui-border-default px-4 font-bold hover:bg-ui-interactive-hover">Search</button>
	{#if query.size}<a href={base} class="inline-flex min-h-[42px] items-center px-2 font-semibold text-ui-text-link">Clear filters</a>{/if}
</form>

<div class="overflow-x-auto rounded-2xl border border-ui-border-default bg-ui-bg-elevated">
	{#if models.length}
		<table class="w-full border-collapse text-left text-sm">
			<thead class="text-ui-text-secondary">
				<tr class="border-b border-ui-border-default">
					<th scope="col" class="p-3 sm:p-4">Model number</th>
					<th scope="col" class="hidden p-4 sm:table-cell">Make</th>
					<th scope="col" class="p-3 sm:p-4">Resolution</th>
					{#if actions}<th scope="col" class="p-3 sm:p-4">Status</th><th scope="col" class="p-3 sm:p-4">Actions</th>{/if}
				</tr>
			</thead>
			<tbody class="divide-y divide-ui-border-subtle">
				{#each models as model (model.id)}
					<tr>
						<td class="p-3 sm:p-4">
							<a href={catalogHref(`${base}/${model.id}`, query)} class="inline-flex items-center gap-3 text-ui-text-link hover:underline">
								<CameraPhoto src={model.has_photo ? cameraPhotoHref(model.id) : undefined} alt="" width="48" height="48" loading="lazy" decoding="async"
									class="size-12 shrink-0 rounded-md border border-ui-border-subtle bg-ui-bg-subtle object-contain" />
								<span>
									<span class="font-bold wrap-anywhere">{model.model}</span>
									<span class="block text-ui-text-secondary sm:hidden">{model.make_name}</span>
								</span>
							</a>
						</td>
						<td class="hidden p-4 sm:table-cell">{model.make_name}</td>
						<td class="p-3 sm:p-4">
							{formatMeasurement(model.resolution_mp, 'MP')}
							<span class="block whitespace-nowrap text-ui-text-secondary">{model.resolution_x} × {model.resolution_y} px</span>
						</td>
						{#if actions}
							<td class="p-3 sm:p-4">{model.is_active ? 'Active' : 'Inactive'}</td>
							<td class="p-3 sm:p-4">{@render actions(model)}</td>
						{/if}
					</tr>
				{/each}
			</tbody>
		</table>
	{:else}
		<p class="p-5 text-ui-text-secondary">{query.size ? 'No camera models match these filters.' : 'No camera models are available yet.'}</p>
	{/if}
</div>
