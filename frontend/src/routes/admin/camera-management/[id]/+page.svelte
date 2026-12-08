<script lang="ts">
	import { page } from '$app/state';
	import CameraDetailsPage from '#lib/cameras/CameraDetailsPage.svelte';
	import ModelStatusAction from '#lib/cameras/ModelStatusAction.svelte';
	import { catalogHref, catalogQuery } from '#lib/cameras/catalog.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const base = '/admin/camera-management';
	const query = $derived(catalogQuery(page.url.searchParams, true));
	const edit = $derived(catalogHref(`${base}/editor`, new URLSearchParams([...query, ['edit', data.id]])));
</script>

{#if form?.message}
	<p role="status" class="mb-4 rounded-lg border border-ui-border-default bg-ui-bg-elevated p-3"
		class:text-ui-error={!form.success}>{form.message}</p>
{/if}
<CameraDetailsPage model={data.model} back={catalogHref(base, query)} backLabel="Back to camera models">
	{#snippet actions()}
		<a href={edit} class="rounded-lg bg-ui-accent px-4 py-2 font-bold text-ui-on-accent">Edit</a>
		<ModelStatusAction id={data.id} active={data.model.is_active} label={`${data.model.make_name} ${data.model.model}`} {query} />
	{/snippet}
</CameraDetailsPage>
