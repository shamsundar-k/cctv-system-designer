<script lang="ts">
	import { page } from '$app/state';
	import AccountControls from '#lib/auth/AccountControls.svelte';
	import ProjectWorkspaceNav from '#lib/projects/ProjectWorkspaceNav.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
	const isCameraLayout = $derived(page.route.id === '/dashboard/projects/[id]/design');
	const workspacePage = $derived(page.route.id === '/dashboard' ? 'projects'
		: page.route.id === '/dashboard/camera-catalog' ? 'catalog' : undefined);
</script>

<div class="flex min-h-svh flex-col bg-ui-bg-page text-ui-text-primary">
	{#if !isCameraLayout}
		<header class="flex min-h-[76px] flex-wrap items-center justify-between gap-x-5 gap-y-2 border-b border-ui-border-default bg-ui-bg-elevated px-[clamp(14px,4vw,64px)] py-3">
			<ProjectWorkspaceNav current={workspacePage} />
			<div class="ml-auto min-w-0"><AccountControls user={data.user} /></div>
		</header>
	{/if}
	{@render children()}
</div>
