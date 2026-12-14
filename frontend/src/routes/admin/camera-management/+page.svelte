<script lang="ts">
	import { page } from '$app/state';
	import CameraCatalog from '#lib/cameras/CameraCatalog.svelte';
	import CameraManagementTabs from '#lib/cameras/CameraManagementTabs.svelte';
	import ModelStatusAction from '#lib/cameras/ModelStatusAction.svelte';
	import { catalogHref, catalogQuery } from '#lib/cameras/catalog.ts';
	import ToastNotice from '#lib/feedback/ToastNotice.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const base = '/admin/camera-management';
	const query = $derived(catalogQuery(page.url.searchParams, true));
	const saveNotice = $derived(
		page.url.searchParams.get('saved') === 'created' ? 'Camera model created.' :
		page.url.searchParams.get('saved') === 'updated' ? 'Camera model updated.' : ''
	);
</script>

<svelte:head><title>Camera management — CCTV Designer</title></svelte:head>

<header class="mb-6 flex flex-wrap items-center justify-between gap-4">
	<h1 class="font-serif text-4xl font-bold sm:text-5xl">Camera management</h1>
	<a href={catalogHref(`${base}/editor`, query)} class="rounded-lg bg-ui-accent px-4 py-3 font-bold text-ui-on-accent">Add camera model</a>
</header>
<CameraManagementTabs current="models" />
<ToastNotice notice={saveNotice ? { title: saveNotice } : undefined} />
{#if form?.message}
	<p role="status" class="mb-4 rounded-lg border border-ui-border-default bg-ui-bg-elevated p-3"
		class:text-ui-error={!form.success}>{form.message}</p>
{/if}
<CameraCatalog models={data.models} makes={data.makes} params={page.url.searchParams} {base}>
	{#snippet actions(model)}
		{@const edit = new URLSearchParams(query)}
		{@const editorHref = catalogHref(`${base}/editor`, new URLSearchParams([...edit, ['edit', model.id]]))}
		<div class="flex flex-wrap items-center gap-2">
			<a href={editorHref} aria-label={`Edit ${model.make_name} ${model.model}`} class="inline-flex min-h-10 items-center px-2 font-bold text-ui-text-link">Edit</a>
			<ModelStatusAction id={model.id} active={model.is_active} label={`${model.make_name} ${model.model}`} {query} />
		</div>
	{/snippet}
</CameraCatalog>
