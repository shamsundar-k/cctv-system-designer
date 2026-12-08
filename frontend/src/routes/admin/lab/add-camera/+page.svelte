<script lang="ts">
	import CameraModelForm from '../../../../lib/labs/camera-models/CameraModelForm.svelte';
	import CameraModelToaster from '../../../../lib/labs/camera-models/CameraModelToaster.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const notice = $derived.by(() => {
		if (form?.saved) {
			return { tone: 'success' as const, title: form.message, description: 'Available in the camera model catalog.' };
		}
		if (form?.message || form?.errors) {
			return {
				tone: 'error' as const,
				title: 'Camera model could not be saved',
				description: form.message ?? 'Review the highlighted fields and try again.'
			};
		}
		return null;
	});
</script>

<svelte:head><title>{data.edit ? 'Edit camera model' : 'Add camera model'} — CCTV Designer</title></svelte:head>

<div class="editor">
	<nav aria-label="Camera model navigation">
		<a href="/admin/lab/camera-models">← Camera models</a>
	</nav>

	{#key data.edit}
		{#key form}
			<CameraModelForm makes={data.makes} edit={data.edit} currentMakeId={data.selected?.make_id}
				values={form?.values ?? data.selected ?? undefined} errors={form?.errors}
				makeName={form?.makeName} makeError={form?.makeError} makeMessage={form?.makeMessage}
				message={form?.message} saved={form?.saved} />
		{/key}
	{/key}
</div>

<CameraModelToaster {notice} />

<style>
	.editor { max-width: 860px; }
	nav { margin-bottom: 16px; }
	a { color: var(--color-text-link); font-weight: 700; }
</style>
