<script lang="ts">
	import PublicHeader from '#lib/PublicHeader.svelte';
	import { homeForRole } from '#lib/auth/home.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const tools = $derived([
		{
			id: 'catalog', title: 'Camera Catalog', image: 'home-cameras.webp',
			description: 'Browse CCTV cameras and explore their technical specifications.',
			href: '/camera-catalog', action: 'Browse cameras'
		},
		{
			id: 'simulator', title: '3D FOV Simulator', image: 'home-fov.webp',
			description: 'Adjust the lens and mounting height to see how coverage changes.',
			href: '/tools/3d-fov', action: 'Launch simulator'
		},
		{
			id: 'designer', title: 'Project Designer', image: 'home-map.svg',
			description: 'Place cameras on a map and review their coverage.',
			href: data.user ? homeForRole(data.user.role) : '/login',
			action: !data.user ? 'Log in to design' : data.user.role === 'admin' ? 'Open management portal' : 'Open my projects'
		}
	]);
</script>

<svelte:head>
	<title>CCTV Designer — Camera Catalog, 3D FOV Simulator and Project Designer</title>
	<meta name="description" content="Browse CCTV cameras and simulate coverage without an account. Log in to place cameras on a map and manage projects." />
</svelte:head>

<PublicHeader landing user={data.user} />
<main>
	<h1 class="sr-only">CCTV design tools</h1>
	{#each tools as tool (tool.id)}
		<section id={tool.id} aria-labelledby={tool.id + '-title'}>
			<div class="content">
				<div>
					<h2 id={tool.id + '-title'} class="font-serif">{tool.title}</h2>
					<p class="description">{tool.description}</p>
					<a class="action" href={tool.href}>{tool.action} <span aria-hidden="true">→</span></a>
					{#if tool.id !== 'designer'}
						<p class="note">No sign-in or registration required.</p>
					{:else if !data.user}
						<p class="note">New here? <a href="/register">Register for an account</a></p>
					{:else if data.user.role === 'admin'}
						<p class="note">Use a standard account to design projects.</p>
					{/if}
				</div>
				<img src={'/images/' + tool.image} alt="" loading={tool.id === 'designer' ? 'lazy' : 'eager'} />
			</div>
		</section>
	{/each}
</main>

<style>
	.content {
		display: grid;
		grid-template-columns: 1fr 1fr;
		align-items: center;
		gap: 5%;
		width: min(90%, 1280px);
		min-height: clamp(430px, 70vh, 720px);
		margin-inline: auto;
		padding-block: clamp(3rem, 5vw, 5rem);
	}
	h2 {
		font-size: clamp(2rem, 4.6vw, 4.25rem);
		font-weight: 700;
		letter-spacing: -.035em;
		line-height: 1.08;
		color: var(--color-primary);
	}
	h2::after {
		content: '';
		display: block;
		width: 1.4em;
		height: 4px;
		background: var(--color-accent);
		margin: .48em 0 .36em;
	}
	.description { max-width: 32ch; font-size: clamp(1.125rem, 1.8vw, 1.55rem); line-height: 1.45; }
	.action {
		display: inline-flex;
		align-items: center;
		gap: .7em;
		margin-top: 1.8em;
		padding: .65em 1.35em;
		border-radius: .55rem;
		background: var(--color-primary);
		color: var(--color-on-primary);
		font-size: clamp(1rem, 1.45vw, 1.25rem);
		font-weight: 600;
	}
	.action:hover { background: var(--color-primary-hover); }
	.action span { font-size: 1.35em; line-height: 1; }
	.note { margin-top: .8rem; color: var(--color-text-secondary); }
	.note a { text-decoration: underline; text-underline-offset: .2em; font-weight: 600; }
	a:focus-visible { outline: 3px solid var(--color-border-focus); outline-offset: 4px; }
	img { width: 100%; aspect-ratio: 4/3; justify-self: center; }
	#catalog img { width: 56%; filter: drop-shadow(0 12px 10px rgb(0 0 0 / .13)); }
	#simulator { background: var(--color-bg-subtle); }
	#simulator img { order: -1; width: 88%; }
	#designer img { aspect-ratio: 60/41; border: 1px solid var(--color-border-default); border-radius: 1rem; }
	@media (max-width: 720px) {
		.content { grid-template-columns: 1fr; gap: 2rem; width: 88%; }
		#simulator img { order: 0; }
	}
</style>
