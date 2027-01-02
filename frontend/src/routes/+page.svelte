<script lang="ts">
	import PublicHeader from '#lib/PublicHeader.svelte';
	import { homeForRole } from '#lib/auth/home.ts';
	import { cubicOut } from 'svelte/easing';
	import { draw, fade } from 'svelte/transition';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let showMapMotion = $state(false);

	// Account for the actual header height, including wrapped account controls.
	function measureHeader(node: HTMLElement) {
		const header = node.querySelector('header');
		if (!header) return;
		const update = () => node.style.setProperty('--landing-header-height', `${header.getBoundingClientRect().height}px`);
		update();
		node.dataset.headerReady = '';
		const observer = new ResizeObserver(update);
		observer.observe(header);
		return { destroy: () => observer.disconnect() };
	}

	// Keep the server-rendered content visible until we know it is below the fold.
	function revealSection(node: HTMLElement, id: string) {
		const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
		if (motion.matches || !('IntersectionObserver' in window)) return;

		const bounds = node.getBoundingClientRect();
		const visibleHeight = Math.max(0, Math.min(bounds.bottom, window.innerHeight) - Math.max(bounds.top, 0));
		const threshold = 0.24;
		let observer: IntersectionObserver;
		if (id !== 'catalog' && visibleHeight < bounds.height * threshold) {
			node.classList.add('reveal-pending');
		}

		function reveal() {
			observer.disconnect();
			node.classList.remove('reveal-pending');
			node.removeEventListener('focusin', reveal);
		}

		observer = new IntersectionObserver(([entry]) => {
			if (entry.intersectionRatio >= threshold) reveal();
		}, { threshold });
		observer.observe(node);
		node.addEventListener('focusin', reveal);

		return {
			destroy() {
				observer.disconnect();
				node.classList.remove('reveal-pending');
				node.removeEventListener('focusin', reveal);
			}
		};
	}

	function animateMap(node: HTMLElement, id: string) {
		if (id !== 'designer' || !('IntersectionObserver' in window)) return;
		const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
		if (motion.matches) return;
		const observer = new IntersectionObserver(([entry]) => {
			if (entry.intersectionRatio >= 0.3) {
				if (!motion.matches) showMapMotion = true;
				observer.disconnect();
			}
		}, { threshold: 0.3 });
		observer.observe(node);
		return { destroy: () => observer.disconnect() };
	}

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

<div class="home-page" use:measureHeader>
<PublicHeader landing user={data.user} />
<main>
	<h1 class="sr-only">CCTV design tools</h1>
	{#each tools as tool, index (tool.id)}
		<section id={tool.id} aria-labelledby={tool.id + '-title'} use:revealSection={tool.id}>
			<div class="content">
				<div class="copy">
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
				<div class="visual" use:animateMap={tool.id}>
					<img src={'/images/' + tool.image} alt="" loading={tool.id === 'designer' ? 'lazy' : 'eager'} />
					{#if tool.id === 'designer' && showMapMotion}
						<svg class="coverage-motion" viewBox="0 0 600 410" aria-hidden="true" focusable="false">
							<g transform="translate(107 299) rotate(-8)">
								<path d="M0 0 130-58A142 142 0 0 1 130 58Z" in:draw={{ duration: 1000, delay: 400, easing: cubicOut }} />
								<g in:fade={{ duration: 400, delay: 700 }}>
									<path class="sweep" d="M0 0 142 0" />
								</g>
							</g>
							<g transform="translate(366 85) rotate(83)">
								<path d="M0 0 130-58A142 142 0 0 1 130 58Z" in:draw={{ duration: 1000, delay: 560, easing: cubicOut }} />
								<g in:fade={{ duration: 400, delay: 860 }}>
									<path class="sweep second-sweep" d="M0 0 142 0" />
								</g>
							</g>
						</svg>
					{/if}
				</div>
			</div>
			{#if index < tools.length - 1}
				<a class="next-section" href={'#' + tools[index + 1].id} aria-label={'Scroll to ' + tools[index + 1].title}>
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
						<path d="M12 4v15m-6-6 6 6 6-6" />
					</svg>
				</a>
			{/if}
		</section>
	{/each}
</main>
</div>

<style>
	.home-page > :global(header) { position: sticky; top: 0; z-index: 20; }
	section, section a { scroll-margin-top: var(--landing-header-height, 0px); }
	.content {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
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
		transition: background-color 180ms ease, transform 180ms ease, box-shadow 180ms ease;
	}
	.action:hover {
		background: var(--color-primary-hover);
		transform: translateY(-2px);
		box-shadow: 0 6px 18px color-mix(in srgb, var(--color-primary) 20%, transparent);
	}
	.action:active { background: var(--color-primary-active); transform: translateY(0) scale(.98); }
	.action span { font-size: 1.35em; line-height: 1; transition: transform 180ms ease; }
	.action:hover span, .action:focus-visible span { transform: translateX(3px); }
	.note { margin-top: .8rem; color: var(--color-text-secondary); }
	.note a { text-decoration: underline; text-underline-offset: .2em; font-weight: 600; }
	a:focus-visible { outline: 3px solid var(--color-border-focus); outline-offset: 4px; }
	.visual {
		position: relative;
		width: 100%;
		justify-self: center;
		transition: opacity 600ms ease, transform 600ms cubic-bezier(.22, 1, .36, 1), scale 300ms ease;
	}
	img { display: block; width: 100%; aspect-ratio: 4/3; }
	#catalog .visual { width: 56%; }
	#catalog img { filter: drop-shadow(0 12px 10px rgb(0 0 0 / .13)); }
	#simulator { background: var(--color-bg-subtle); }
	#simulator .visual { order: -1; width: 88%; }
	#designer .visual { border: 1px solid var(--color-border-default); border-radius: 1rem; overflow: hidden; }
	#designer img { aspect-ratio: 60/41; }
	.copy { transition: opacity 500ms ease, transform 500ms cubic-bezier(.22, 1, .36, 1); }
	#simulator { --copy-offset: 36px; --visual-offset: -40px; }
	#designer { --copy-offset: -36px; --visual-offset: 40px; }
	section:global(.reveal-pending) .copy { opacity: 0; transform: translateX(var(--copy-offset, 0)); }
	section:global(.reveal-pending) .visual { opacity: 0; transform: translateX(var(--visual-offset, 0)); }
	section:focus-within .copy, section:focus-within .visual { opacity: 1; transform: none; transition-duration: 0ms; }
	.next-section { display: none; }

	@media (min-width: 721px) {
		section {
			display: flex;
			flex-direction: column;
			min-height: calc(100dvh - var(--landing-header-height, 0px));
			min-width: 0;
			overflow: clip;
			scroll-snap-align: start;
		}
		.content {
			flex: 1;
			min-height: 0;
			padding-block: clamp(2rem, 4vh, 4rem);
		}
		.visual { max-width: max(220px, calc((100dvh - 12rem) * 1.33)); }
		.next-section {
			display: grid;
			place-items: center;
			align-self: center;
			flex: none;
			width: 44px;
			height: 44px;
			margin-bottom: clamp(1rem, 3vh, 2rem);
			border: 1px solid var(--color-border-default);
			border-radius: 50%;
			color: var(--color-primary);
			transition: background-color 180ms ease, border-color 180ms ease;
		}
		.next-section:hover { background: var(--color-interactive-hover); border-color: var(--color-accent); }
		.next-section svg { width: 22px; height: 22px; }
	}
	@media (min-width: 721px) and (prefers-reduced-motion: no-preference) {
		:global(html:has(.home-page[data-header-ready])) { scroll-snap-type: y proximity; }
		.next-section svg { animation: nudge 1.25s 700ms ease-in-out 3; }
		section:global(.reveal-pending) .next-section svg { animation-play-state: paused; }
	}
	@keyframes nudge {
		0%, 100% { transform: translateY(0); }
		50% { transform: translateY(4px); }
	}

	@media (prefers-reduced-motion: no-preference) {
		#catalog .copy > h2, #catalog .copy > .description, #catalog .copy > .action,
		#catalog .copy > .note { animation: enter 550ms cubic-bezier(.22, 1, .36, 1) both; }
		#catalog .copy > .description { animation-delay: 70ms; }
		#catalog .copy > .action { animation-delay: 140ms; }
		#catalog .copy > .note { animation-delay: 210ms; }
		#catalog .visual { animation: enter 700ms 100ms cubic-bezier(.22, 1, .36, 1) both; }
		#catalog .copy:focus-within > * { animation: none; }
	}
	@keyframes enter { from { opacity: 0; translate: 0 22px; } to { opacity: 1; translate: 0 0; } }

	.coverage-motion { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
	.coverage-motion path { fill: none; stroke: var(--color-accent); stroke-width: 2; stroke-linecap: round; }
	.coverage-motion .sweep {
		stroke-width: 2.5;
		transform-origin: 0 0;
		animation: scan 2.6s 800ms ease-in-out both;
	}
	.coverage-motion .second-sweep { animation-delay: 960ms; }
	@keyframes scan {
		0% { transform: rotate(-24deg); opacity: 0; }
		15% { opacity: .9; }
		50% { transform: rotate(24deg); }
		85% { opacity: .9; }
		100% { transform: rotate(-24deg); opacity: 0; }
	}
	@media (hover: hover) { .visual:hover { scale: 1.025; } }
	@media (max-width: 720px) {
		.content { grid-template-columns: 1fr; gap: 2rem; width: 88%; }
		#simulator .visual { order: 0; }
		section:global(.reveal-pending) .copy { transform: translateY(24px); }
		section:global(.reveal-pending) .visual { transform: translateY(32px); }
	}
	@media (prefers-reduced-motion: reduce) {
		section:global(.reveal-pending) .copy, section:global(.reveal-pending) .visual { opacity: 1; transform: none; }
		.action:hover, .action:active, .action:hover span, .action:focus-visible span { transform: none; }
		.visual:hover { scale: 1; }
		.coverage-motion { display: none; }
	}
</style>
