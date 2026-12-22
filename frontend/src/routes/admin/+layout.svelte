<script lang="ts">
	import { page } from '$app/state';
	import AccountControls from '#lib/auth/AccountControls.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
	const isMapsLab = $derived(page.route.id === '/admin/lab/maps');
	const isFovLab = $derived(page.route.id === '/admin/lab/camera-fov');
	const isCameraEditor = $derived(page.route.id === '/admin/camera-management/editor');
</script>

<div class="admin-shell" class:admin-shell--maps={isMapsLab} class:admin-shell--fov={isFovLab}>
	<header class="admin-header">
		<a class="admin-brand" href="/admin"><span class="brand-mark" aria-hidden="true"></span><span>CCTV <strong>Admin</strong></span></a>
		<nav aria-label="Administration navigation">
			<a href="/admin">Overview</a>
			<a href="/admin/users">Users</a>
			<a href="/admin/camera-management" aria-current={page.url.pathname.startsWith("/admin/camera-management") ? "true" : undefined}>Camera management</a>
			<a href="/admin/audit-log">Audit log</a>
			<a class="lab-link" href="/admin/lab">Development lab <span>Experimental</span></a>
		</nav>
		<div class="ml-auto min-w-0"><AccountControls user={data.user} /></div>
	</header>
	<main class="admin-main" class:admin-main--maps={isMapsLab} class:admin-main--camera-editor={isCameraEditor}>{@render children()}</main>
</div>

<style>
	.admin-shell { min-height: 100svh; background: var(--color-bg-page); color: var(--color-text-primary); }
	.admin-header { display: flex; min-height: 76px; align-items: center; gap: 30px; padding: 14px clamp(20px, 4vw, 64px); border-bottom: 1px solid var(--color-border-default); background: var(--color-bg-elevated); }
	.admin-brand { display: inline-flex; align-items: center; gap: 10px; font-size: 1.18rem; font-weight: 650; letter-spacing: -.04em; white-space: nowrap; }
	.admin-brand strong { font-weight: 800; }
	.brand-mark { display: block; width: 34px; height: 34px; border: 8px dotted var(--color-primary); border-radius: 50%; }
	nav { display: flex; flex: 1; flex-wrap: wrap; gap: clamp(14px, 2.5vw, 32px); color: var(--color-text-secondary); font-size: .93rem; font-weight: 700; }
	nav a:hover, nav a:focus-visible { color: var(--color-text-link); }
	.lab-link { display: inline-flex; align-items: center; gap: 7px; }
	.lab-link span { padding: 3px 6px; border: 1px solid color-mix(in srgb, var(--color-accent) 32%, transparent); border-radius: 999px; background: color-mix(in srgb, var(--color-accent) 9%, transparent); color: var(--color-text-link); font-size: .6rem; letter-spacing: .06em; text-transform: uppercase; }
	.admin-main { width: min(1180px, calc(100% - 40px)); margin: 0 auto; padding: 44px 0 70px; }
	@media (max-width: 760px) { .admin-header { flex-wrap: wrap; gap: 14px; } nav { order: 3; flex-basis: 100%; } .admin-main { width: min(100% - 28px, 1180px); padding-top: 28px; } }
	.admin-shell--maps { display: flex; flex-direction: column; }
	.admin-shell--fov { display: flex; flex-direction: column; min-height: 100dvh; }
	.admin-shell--fov .admin-header { display: none; }
	.admin-shell--fov .admin-main { display: flex; flex-direction: column; flex: 1; width: 100%; padding: 0; }
	.admin-main--maps { display: flex; flex: 1; flex-direction: column; width: 100%; padding: 8px 12px 12px; }
	.admin-main--camera-editor { width: calc(100% - 40px); padding-block: 16px; }
	@media (max-width: 760px) { .admin-main--camera-editor { width: calc(100% - 28px); } }
</style>
