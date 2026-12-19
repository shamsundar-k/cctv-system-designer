<script lang="ts">
	let { current }: {
		current?: 'projects' | 'catalog';
	} = $props();

	const link = 'inline-flex min-h-[44px] items-center text-sm font-semibold text-ui-text-secondary hover:text-ui-text-link hover:underline aria-[current=page]:font-bold aria-[current=page]:text-ui-text-link aria-[current=page]:underline aria-[current=page]:underline-offset-4';
</script>

<nav aria-label="Project workspace" class="flex min-w-0 flex-wrap items-center gap-x-5">
	<a href="/dashboard" aria-current={current === 'projects' ? 'page' : undefined} class={link}>My projects</a>
	<a href="/dashboard/camera-catalog" aria-current={current === 'catalog' ? 'page' : undefined} class={link}>Camera catalog</a>
</nav>
