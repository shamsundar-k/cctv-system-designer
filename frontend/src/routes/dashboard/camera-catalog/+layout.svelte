<script lang="ts">
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<main class="mx-auto w-[min(1180px,calc(100%-2rem))] py-8 sm:py-11">
	{@render children()}
</main>
