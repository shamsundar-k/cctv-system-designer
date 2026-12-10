<script lang="ts">
	const labs = [
		{ title: 'Maps', href: '/admin/lab/maps' },
		{ title: 'Camera FOV', href: '/admin/lab/camera-fov' },
		{ title: 'Add camera', href: '/admin/lab/add-camera' },
		{ title: 'Add camera makes', href: '/admin/lab/add-camera-makes' },
		{ title: 'Camera models', href: '/admin/lab/camera-models' },
		{ title: 'Camera catalog', href: '/admin/lab/camera-catalog' },
		{ title: 'New project', href: '/admin/lab/new-project' },
		{ title: 'Role-based home', href: '/admin/lab/role-based-home' }
	];
</script>

<svelte:head>
	<title>Development labs — CCTV Designer</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<div class="dialog-backdrop">
	<dialog open aria-labelledby="lab-dialog-title">
		<header>
			<div>
				<p>Admin only</p>
				<h1 id="lab-dialog-title">Development labs</h1>
			</div>
			<a class="close" href="/admin" aria-label="Close development labs">×</a>
		</header>

		<nav aria-label="Development labs">
			{#each labs as lab}
				<a href={lab.href}><span>{lab.title}</span><span aria-hidden="true">→</span></a>
			{/each}
		</nav>
	</dialog>
</div>

<style>
	.dialog-backdrop { display: grid; min-height: min(560px, calc(100svh - 190px)); place-items: center; padding: 24px; }
	dialog { position: static; width: min(440px, 100%); margin: 0; padding: 0; overflow: hidden; border: 1px solid var(--color-border-default); border-radius: 14px; background: var(--color-bg-elevated); color: var(--color-text-primary); box-shadow: 0 24px 70px rgb(0 0 0 / .14); }
	header { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; padding: 22px 22px 18px; border-bottom: 1px solid var(--color-border-subtle); }
	header p { margin: 0 0 5px; color: var(--color-text-link); font-size: .68rem; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; }
	h1 { margin: 0; font-size: 1.25rem; letter-spacing: -.02em; }
	.close { display: grid; width: 30px; height: 30px; place-items: center; border-radius: 7px; color: var(--color-text-secondary); font-size: 1.35rem; line-height: 1; }
	.close:hover, .close:focus-visible { background: var(--color-interactive-hover); color: var(--color-text-primary); }
	nav { display: grid; padding: 8px; }
	nav a { display: flex; min-height: 52px; align-items: center; justify-content: space-between; gap: 16px; padding: 0 14px; border-radius: 8px; font-size: .9rem; font-weight: 700; }
	nav a:hover, nav a:focus-visible { background: var(--color-interactive-hover); }
	nav a span:last-child { color: var(--color-text-link); font-size: 1.1rem; }
	@media (max-width: 520px) { .dialog-backdrop { min-height: 420px; padding: 0; } }
</style>
