<script lang="ts">
	import { page } from '$app/state';
	import CameraMakeDialog from '#lib/cameras/CameraMakeDialog.svelte';
	import CameraManagementTabs from '#lib/cameras/CameraManagementTabs.svelte';
	import { catalogAction, catalogHref } from '#lib/cameras/catalog.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const base = '/admin/camera-management/makes';
	const query = $derived(new URLSearchParams(data.q ? { q: data.q } : {}));
	const back = $derived(catalogHref(base, query));
	const saved = $derived(page.url.searchParams.get('saved'));

	function dialogQuery(id: string) {
		return new URLSearchParams([...query, ['dialog', id]]);
	}
</script>

<svelte:head><title>Camera makes — CCTV Designer</title></svelte:head>

<header class="mb-6 flex flex-wrap items-center justify-between gap-4">
	<h1 class="font-serif text-4xl font-bold sm:text-5xl">Camera management</h1>
	<a href={catalogHref(base, dialogQuery('new'))} class="rounded-lg bg-ui-accent px-4 py-3 font-bold text-ui-on-accent">Add make</a>
</header>
<CameraManagementTabs current="makes" />
{#if saved === 'created' || saved === 'updated'}
	<p role="status" class="mb-4 rounded-lg border border-ui-border-default bg-ui-bg-elevated p-3">
		{saved === 'created' ? 'Camera make added.' : 'Camera make updated.'}
	</p>
{/if}
{#if !data.dialog && form?.message}<p role="alert" class="mb-4 text-ui-error">{form.message}</p>{/if}

<form method="GET" action={base} class="mb-5 flex flex-wrap items-end gap-3">
	<label class="grid w-full max-w-xs gap-1 text-sm font-semibold">
		Search makes
		<input name="q" type="search" value={data.q} maxlength="150" class="min-h-[42px] rounded-lg border border-ui-border-default bg-ui-bg-surface px-3" />
	</label>
	<button class="min-h-[42px] cursor-pointer rounded-lg border border-ui-border-default px-4 font-bold hover:bg-ui-interactive-hover">Search</button>
	{#if data.q}<a href={base} class="inline-flex min-h-[42px] items-center font-semibold text-ui-text-link">Clear search</a>{/if}
</form>

<div class="overflow-x-auto rounded-2xl border border-ui-border-default bg-ui-bg-elevated">
	{#if data.makes.length}
		<table class="w-full border-collapse text-left text-sm">
			<thead class="border-b border-ui-border-default text-ui-text-secondary">
				<tr><th scope="col" class="p-4">Make name</th><th scope="col" class="p-4">Models</th><th scope="col" class="p-4">Actions</th></tr>
			</thead>
			<tbody class="divide-y divide-ui-border-subtle">
				{#each data.makes as make (make.id)}
					<tr>
						<td class="p-4 font-semibold wrap-anywhere">{make.name}</td>
						<td class="p-4">
							<a href={catalogHref('/admin/camera-management', new URLSearchParams({ make: make.id }))}
								aria-label={`View ${make.model_count} models for ${make.name}`} class="font-bold text-ui-text-link hover:underline">{make.model_count}</a>
						</td>
						<td class="p-4">
							<a href={catalogHref(base, dialogQuery(make.id))} aria-label={`Edit ${make.name}`} class="font-bold text-ui-text-link hover:underline">Edit</a>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	{:else}
		<p class="p-5 text-ui-text-secondary">{data.q ? 'No camera makes match this search.' : 'No camera makes are available yet.'}</p>
	{/if}
</div>

{#if data.dialog}
	{#key data.dialog}
		<CameraMakeDialog editing={data.dialog !== 'new'} name={form?.name ?? data.selected?.name ?? ''}
			message={form?.message} action={catalogAction('save', dialogQuery(data.dialog))} {back} />
	{/key}
{/if}
