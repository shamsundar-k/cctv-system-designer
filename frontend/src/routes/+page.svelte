<script lang="ts">
	import PublicHeader from '#lib/PublicHeader.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const tools = $derived([
		{
			title: 'Camera Catalog', image: 'cctv-camera.png', href: '/camera-catalog',
			description: 'Search by make or model and check resolution, lens range and viewing angles.',
			action: 'Browse Cameras', icon: 'M2 6h13v12H2z M15 10l7-4v12l-7-4z'
		},
		{
			title: '3D FOV Simulator', image: 'simulator.webp', href: '/tools/3d-fov',
			description: 'Adjust the lens and mounting height to see coverage and estimated detail at a distance.',
			action: 'Launch 3D FOV Simulator', icon: 'M12 2l10 5v10l-10 5-10-5V7z M2 7l10 5 10-5 M12 12v10'
		},
		{
			title: 'Project Workspace', accountRequired: true, image: 'workspace.webp', href: data.user ? '/dashboard' : '/register',
			description: 'Create projects, set site locations and open each site on a map to plan your camera layout.',
			action: data.user ? 'Open Project Workspace' : 'Register for Workspace', icon: 'M2 5h7l3 3h10v12H2z'
		}
	]);
</script>

<svelte:head>
	<title>CCTV Designer — Camera Catalog and 3D FOV Simulator</title>
	<meta name="description" content="Browse CCTV cameras and simulate field of view without registration. Sign in to create and manage projects." />
</svelte:head>

<div class="homepage">
<PublicHeader user={data.user} />
<main>
	<section class="intro" aria-labelledby="headline">
		<div class="copy">
			<h1 id="headline">Plan better<br />CCTV systems.</h1>
			<p class="lead">Explore cameras and visualise surveillance coverage.</p>
			<div class="actions">
				<a class="action launch" href="/tools/3d-fov"><span aria-hidden="true">▶</span> Launch 3D FOV Simulator</a>
				<a class="action" href="/camera-catalog">Browse Camera Catalog</a>
			</div>
			<div class="access">
				<p><strong>No registration required</strong>Browse cameras and simulate coverage.</p>
				<p><strong>Projects require an account</strong>
					{#if data.user}<a href="/dashboard">Open your projects</a>
					{:else}<a href="/login">Log in</a> or <a href="/register">register</a> to save and manage projects.{/if}
				</p>
			</div>
		</div>
		<div class="visual">
			<div class="scene" role="img" aria-label="Sample camera at a height of four metres with a 3D coverage footprint and camera view">
				<div class="inset"></div>
				<span>Sample lens · 6 mm</span>
			</div>
		</div>
	</section>
	<section class="tools" aria-labelledby="tools-title">
		<h2 id="tools-title">Explore the tools</h2>
		<div class="cards">
			{#each tools as tool}
				<article>
					<div class="preview">
						<img src={'/images/' + tool.image} alt={tool.accountRequired ? "Project workspace with an illustrative campus map" : ""} class:camera={tool.href === '/camera-catalog'} />
					</div>
					<div class="details">
						<div class="title">
							<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d={tool.icon} /></svg>
							<h3>{tool.title}</h3>
							<span class:privateTool={tool.accountRequired}>{tool.accountRequired ? 'Account required' : 'Guest tool'}</span>
						</div>
						<p>{tool.description}</p>
						<a class="action" class:launch={tool.href === '/tools/3d-fov'} href={tool.href}>{tool.action} <span aria-hidden="true">→</span></a>
					</div>
				</article>
			{/each}
		</div>
	</section>
</main>
</div>

<style>
	main { max-width: 1920px; margin: auto; }
	h1, h2, h3, .lead { font-family: Georgia, 'Times New Roman', serif; color: var(--color-primary); }
	h1, h2, h3 { font-weight: 700; letter-spacing: -.035em; line-height: 1.02; }
	.intro { display: grid; grid-template-columns: 46% 54%; background: var(--color-bg-surface); border-bottom: 1px solid var(--color-border-subtle); }
	.copy { padding: clamp(32px,3vw,56px) 1vw clamp(32px,3vw,56px) 3vw; }
	h1 { font-size: clamp(3.5rem,5.35vw,6.4rem); }
	h1::after { content: ''; display: block; width: 82px; height: 5px; border-radius: 8px; background: var(--color-accent); margin: 18px 0 12px; }
	.lead { font-size: clamp(1.45rem,2.12vw,2.55rem); line-height: 1.15; max-width: 28ch; }
	.actions, .access { display: flex; gap: 14px; margin-top: clamp(22px,2vw,36px); }
	.actions { flex-wrap: wrap; }
	.action { display: inline-flex; align-items: center; justify-content: center; gap: 10px; padding: .65em 1em; border: 2px solid var(--color-primary); color: var(--color-primary); border-radius: 8px; font-weight: 700; }
	.actions .action { font-size: clamp(.9rem,1.18vw,1.4rem); }
	.launch { background: var(--color-accent); border-color: var(--color-accent); color: var(--color-text-primary); }
	.action:hover { color: var(--color-on-primary); background: var(--color-primary); border-color: var(--color-primary); }
	a:focus-visible { outline: 3px solid var(--color-border-focus); outline-offset: 4px; }
	.access { font-size: clamp(.8rem,.94vw,1.05rem); color: var(--color-text-secondary); }
	.access p { flex: 1; }
	.access p + p { padding-left: 16px; border-left: 1px solid var(--color-border-strong); }
	.access strong { display: block; color: var(--color-primary); font-size: 1.08em; margin-bottom: 4px; }
	.access a { text-decoration: underline; }
	.visual { display: grid; align-items: center; padding: 2vw 2vw 2vw 1vw; background: linear-gradient(110deg,var(--color-bg-surface),var(--color-bg-subtle)); }
	.scene { position: relative; aspect-ratio: 1.65; background: url('/images/simulator.webp') 83% 43% / 201% auto no-repeat; border-radius: 12px; box-shadow: 0 12px 34px color-mix(in srgb,var(--color-primary) 16%,transparent); border: 1px solid var(--color-border-default); }
	.inset { position: absolute; top: 4%; right: 3%; width: 30%; aspect-ratio: 315 / 203; background: url('/images/simulator.webp') left bottom / 457% auto; border-radius: 8px; border: 1px solid var(--color-border-strong); }
	.scene span { position: absolute; bottom: 4%; left: 3%; font-size: .82rem; font-weight: 600; color: var(--color-text-inverse); background: var(--color-bg-inverse); padding: 6px 12px; border-radius: 6px; }
	.tools { padding: 1.7vw 2vw 3vw; }
	h2 { display: flex; align-items: center; justify-content: center; gap: 1em; font-size: clamp(2rem,2.8vw,3.4rem); margin: 0 0 1.6vw; }
	h2::before, h2::after { content: ''; width: 21%; height: 1px; background: var(--color-border-strong); }
	.cards { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 1.7vw; }
	article { display: flex; flex-direction: column; border: 1px solid var(--color-border-default); border-radius: 14px; background: var(--color-bg-surface); overflow: hidden; }
	article img { width: 100%; aspect-ratio: 2.45; object-fit: cover; object-position: top; background: var(--color-bg-subtle); border-bottom: 1px solid var(--color-border-subtle); }
	article img.camera { object-fit: contain; background: radial-gradient(var(--color-bg-elevated),var(--color-bg-subtle)); }
	.details { display: flex; flex-direction: column; align-items: start; flex: 1; gap: 14px; padding: clamp(16px,1.3vw,26px); }
	.title { display: flex; align-items: center; gap: 8px; width: 100%; flex-wrap: wrap; color: var(--color-primary); }
	.title svg { width: 1.65rem; }
	h3 { font-size: clamp(1.35rem,1.75vw,2rem); }
	.title span { font-size: .75rem; font-weight: 600; margin-left: auto; background: var(--color-bg-subtle); border-radius: 6px; padding: 5px 8px; }
	.title .privateTool { background: color-mix(in srgb,var(--color-accent) 18%,transparent); }
	.details .action { margin-top: auto; font-size: .95rem; }
	@media (min-width: 1101px) {
		/* Reserve the header's actual height and let the previews absorb extra space. */
		.homepage { display: grid; grid-template-rows: auto minmax(0, 1fr); height: min(100dvh, 1200px); }
		main { display: grid; grid-template-rows: minmax(min-content, 1.12fr) minmax(0, 1fr); width: 100%; margin-block: 0; min-height: 0; }
		.intro, .tools, .cards, article { min-height: 0; }
		.copy { align-self: center; padding-block: clamp(10px, 1.8dvh, 24px); }
		h1 { font-size: clamp(2.5rem, min(4.8vw, 6.9dvh), 5.5rem); }
		h1::after { height: 4px; margin: 1dvh 0; }
		.lead { font-size: clamp(1.15rem, min(2vw, 2.7dvh), 2rem); }
		.actions, .access { margin-top: clamp(8px, 1.6dvh, 20px); gap: 10px; }
		.access { line-height: 1.3; font-size: clamp(.8rem, 1.55dvh, .95rem); }
		.action { padding: .45em .85em; line-height: 1.35; }
		.actions .action { font-size: clamp(.875rem, min(1.18vw, 1.95dvh), 1.25rem); }
		.visual { position: relative; padding: 0; }
		.scene { position: absolute; inset: 2dvh 2vw 2dvh 1vw; aspect-ratio: auto; background-position: 83% 50%; }
		.inset { width: min(27%, 20dvh); }
		.tools { display: grid; grid-template-rows: auto minmax(0, 1fr); padding-block: 1.3dvh 1.7dvh; }
		h2 { font-size: clamp(1.5rem, 3.6dvh, 2.75rem); margin-bottom: 1.3dvh; }
		.cards { grid-template-rows: minmax(0, 1fr); }
		article { display: grid; grid-template-rows: minmax(0, 1fr) auto; overflow: visible; }
		.preview { position: relative; min-height: 0; }
		.preview img { position: absolute; inset: 0; height: 100%; aspect-ratio: auto; border-radius: 13px 13px 0 0; object-position: center; }
		.details { flex: none; padding: clamp(9px, 1.4dvh, 18px) 1.1vw; gap: clamp(6px, 1dvh, 12px); }
		.details p, .details .action { font-size: clamp(.875rem, 1.75dvh, 1rem); line-height: 1.35; }
		h3 { font-size: clamp(1.15rem, min(1.65vw, 2.6dvh), 1.8rem); }
		.title span { padding: 3px 6px; }
	}
	@media (min-width: 1101px) and (max-height: 700px) {
		.copy, .visual, .tools { padding-block: 8px; }
		.actions, .access, h1::after { margin-top: 7px; }
		.details { padding-block: 7px; gap: 5px; }
	}
	@media (min-width: 1101px) and (max-height: 625px) {
		.access p { font-size: .78rem; }
		.access strong { margin-bottom: 0; }
		h1::after { display: none; }
		.lead { margin-top: 5px; max-width: none; font-size: 1.05rem; }
		.tools { padding-block: 5px; }
		h2 { margin-bottom: 5px; }
	}
	@media (max-width: 1100px) {
		.intro { grid-template-columns: 1fr; }
		.copy { padding: 32px 5vw; }
		.visual { padding: 0 5vw 32px; }
		.tools { padding: 32px 5vw; }
		.cards { grid-template-columns: repeat(auto-fit,minmax(min(100%,320px),1fr)); gap: 20px; }
		h2 { margin-bottom: 24px; text-align: center; }
	}
	@media (max-width: 520px) {
		h1 { font-size: 11vw; }
		.access { flex-direction: column; }
		.access p + p { padding: 0; border: none; }
	}
</style>
