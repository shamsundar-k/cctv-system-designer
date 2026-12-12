<script lang="ts">
	import { page } from '$app/state';
	import CameraModelForm from '#lib/cameras/CameraModelForm.svelte';
	import { catalogHref, catalogQuery } from '#lib/cameras/catalog.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const listQuery = $derived(catalogQuery(page.url.searchParams, true));
	const formQuery = $derived(data.edit ? new URLSearchParams([...listQuery, ['edit', data.edit]]) : listQuery);
	const back = $derived(catalogHref('/admin/camera-management', listQuery));
</script>

<svelte:head><title>{data.edit ? 'Edit camera model' : 'Add camera model'} — CCTV Designer</title></svelte:head>

{#key data.edit}
	{#key form}
		<CameraModelForm makes={data.makes} edit={data.edit} currentMakeId={data.selected?.make_id}
			values={form?.values ?? data.selected ?? undefined} errors={form?.errors} estimate={form ? null : data.estimate}
			makeName={form?.makeName} makeError={form?.makeError} makeMessage={form?.makeMessage}
			saveError={form?.message} query={formQuery} {back} />
	{/key}
{/key}
