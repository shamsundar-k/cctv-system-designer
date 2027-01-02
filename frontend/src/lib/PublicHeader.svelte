<script lang="ts">
	import { onMount } from 'svelte';
	import AccountControls from '#lib/auth/AccountControls.svelte';
	import { homeForRole } from '#lib/auth/home.ts';
	import { page } from '$app/state';

	let { user, landing = false }: { user: App.User | null; landing?: boolean } = $props();

	type Theme = 'green-light' | 'gold-light';
	let theme = $state<Theme>('green-light');

	onMount(() => {
		theme = document.documentElement.dataset.theme === 'gold-light' ? 'gold-light' : 'green-light';
	});

	function setTheme(nextTheme: Theme) {
		theme = nextTheme;
		document.documentElement.dataset.theme = nextTheme;
		localStorage.setItem('cctv-theme', nextTheme);
	}
</script>

<header class:landing class="flex flex-wrap items-center gap-x-7 gap-y-3 bg-ui-bg-inverse px-[3vw] py-3 text-ui-text-inverse">
	<a href="/" class="brand font-serif"><span class="brand-mark" aria-hidden="true"></span>CCTV Designer</a>
	{#if !landing}
	<nav class="flex flex-wrap gap-5 font-semibold" aria-label="Tools">
		<a href="/camera-catalog" aria-current={page.url.pathname.startsWith('/camera-catalog') ? 'true' : undefined}>Camera Catalog</a>
		<a href="/tools/3d-fov">3D FOV Simulator</a>
	</nav>
	{/if}
	<div class="ml-auto flex flex-wrap items-center gap-4">
		{#if user}
			<a href={homeForRole(user.role)}>{user.role === 'admin' ? 'Management portal' : 'My projects'}</a>
			<div class="rounded-lg bg-ui-bg-surface px-2 text-ui-text-primary"><AccountControls {user} /></div>
		{:else}
			<a href="/login" class="rounded-lg border px-4 py-2 font-semibold">Log in</a>
			<a href="/register" class="rounded-lg bg-ui-accent px-4 py-2 font-bold text-ui-text-primary">Register</a>
		{/if}
		<div class="theme-switcher" aria-label="Choose colour theme">
				<button type="button" class:active={theme === 'green-light'} aria-label="Use forest and orange theme" aria-pressed={theme === 'green-light'} onclick={() => setTheme('green-light')}>
					<span class="theme-dot forest"></span><span class="theme-dot orange"></span>
				</button>
				<button type="button" class:active={theme === 'gold-light'} aria-label="Use charcoal and gold theme" aria-pressed={theme === 'gold-light'} onclick={() => setTheme('gold-light')}>
					<span class="theme-dot charcoal"></span><span class="theme-dot gold"></span>
				</button>
			</div>
	</div>
</header>

<style>
	.landing { background: var(--color-bg-page); color: var(--color-primary); border-bottom: 1px solid var(--color-border-subtle); }
	.landing .brand-mark { --color-bg-page: var(--color-bg-surface); }
	.landing a[href="/login"] { border: none; padding-inline: 0; }
	.landing a[href="/login"], .landing a[href="/register"] {
		transition: color 180ms ease, background-color 180ms ease, transform 180ms ease;
	}
	.landing a[href="/login"]:hover { color: var(--color-text-link); }
	.landing a[href="/register"]:hover {
		background: color-mix(in srgb, var(--color-accent) 85%, var(--color-bg-page));
		transform: translateY(-2px);
	}
	.landing a[href="/register"]:active { transform: translateY(0) scale(.98); }
	.brand-mark { --color-primary: var(--color-accent); --color-bg-page: var(--color-bg-inverse); }
	a:hover, a[aria-current] { text-decoration: underline; text-underline-offset: 5px; }
	header :global(:focus-visible) { outline: 3px solid var(--color-accent); outline-offset: 3px; }
	@media (prefers-reduced-motion: reduce) {
		.landing a[href="/register"]:hover, .landing a[href="/register"]:active { transform: none; }
	}
</style>
