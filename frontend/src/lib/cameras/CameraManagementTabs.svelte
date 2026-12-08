<script lang="ts">
	let { current }: { current: 'models' | 'makes' } = $props();
</script>

<nav aria-label="Camera management" class="mb-5 flex gap-2 border-b border-ui-border-default pb-2">
	<a href="/admin/camera-management" aria-current={current === 'models' ? 'page' : undefined}>Models</a>
	<a href="/admin/camera-management/makes" aria-current={current === 'makes' ? 'page' : undefined}>Makes</a>
</nav>

<style>
	a { padding: 8px 15px; border-radius: 8px; font-weight: 700; }
	a:hover { background: var(--color-interactive-hover); }
	[aria-current='page'] { background: var(--color-selected-bg); color: var(--color-text-link); }
</style>
