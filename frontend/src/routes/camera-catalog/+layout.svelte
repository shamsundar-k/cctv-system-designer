<script lang="ts">
	import type { LayoutProps } from './$types';

	import PublicHeader from '#lib/PublicHeader.svelte';

	let { data, children }: LayoutProps = $props();
</script>

<PublicHeader user={data.user} />
<main class="mx-auto w-[min(1180px,calc(100%-2rem))] py-8 sm:py-11">
	{@render children()}
</main>
