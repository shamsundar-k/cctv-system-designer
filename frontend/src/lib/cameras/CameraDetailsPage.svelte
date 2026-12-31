<script lang="ts">
	import type { Snippet } from 'svelte';
	import CameraModelDetails from './CameraModelDetails.svelte';
	import type { CameraModelDetails as Model } from './catalog';
	import { cameraPhotoHref } from './photo';
	import CameraPhoto from './CameraPhoto.svelte';

	let { model, back, backLabel = 'Back to catalog', actions }: {
		model: Model; back: string; backLabel?: string; actions?: Snippet;
	} = $props();
</script>

<svelte:head><title>{model.make_name} {model.model} — CCTV Designer</title></svelte:head>

<a href={back} class="inline-block font-bold text-ui-text-link hover:underline">← {backLabel}</a>
<header class="my-6 flex flex-wrap items-start justify-between gap-4">
	<div class="min-w-0">
		<h1 class="font-serif text-4xl font-bold wrap-anywhere">{model.make_name} {model.model}</h1>
		{#if !model.is_active || !model.make_is_active}
			<p class="mt-2 text-sm text-ui-text-secondary">Unavailable for new placements.</p>
		{/if}
	</div>
	{#if actions}<div class="flex flex-wrap items-center gap-3">{@render actions()}</div>{/if}
</header>
<figure class="mb-6 grid max-w-md place-items-center rounded-xl border border-ui-border-default bg-ui-bg-elevated p-4">
	<CameraPhoto src={model.has_photo ? cameraPhotoHref(model.id) : undefined} alt={`${model.make_name} ${model.model}`}
		class="block max-h-72 max-w-full object-contain" />
</figure>
<CameraModelDetails {model} />
