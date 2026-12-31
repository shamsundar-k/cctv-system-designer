<script lang="ts">
	import type { HTMLImgAttributes } from 'svelte/elements';
	import { genericCameraPhoto } from './photo';

	let { src, alt = '', ...attributes }: HTMLImgAttributes = $props();
</script>

{#key src}
	<img {...attributes} src={src || genericCameraPhoto} alt={src ? alt : alt && 'Generic CCTV camera'}
		onerror={(event) => {
			const image = event.currentTarget;
			if (!(image instanceof HTMLImageElement) || image.getAttribute('src') === genericCameraPhoto) return;
			image.src = genericCameraPhoto;
			if (alt) image.alt = 'Generic CCTV camera';
		}} />
{/key}
