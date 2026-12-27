<script lang="ts">
	import type { PageProps } from './$types';
	import './login.css';

	let { data, form }: PageProps = $props();
	let showPassword = $state(false);
</script>

<svelte:head>
	<title>Log in — CCTV Designer</title>
	<meta name="description" content="Log in to continue planning your CCTV system." />
</svelte:head>

<div class="login-page relative min-h-svh overflow-hidden bg-ui-bg-page text-ui-text-primary isolate">
	<header class="relative z-5 flex min-h-[92px] items-center justify-between px-[clamp(24px,7vw,108px)] max-[620px]:min-h-[74px] max-[620px]:px-[18px]">
		<a class="inline-flex items-center gap-[13px] text-[clamp(1.25rem,2vw,1.7rem)] font-[650] tracking-[-0.05em] max-[620px]:gap-[9px] max-[620px]:text-[1.1rem]" href="/" aria-label="CCTV Designer home">
			<span class="login-brand-mark" aria-hidden="true"></span>
			<span>CCTV <strong class="font-extrabold">Designer</strong></span>
		</a>
		<a class="group inline-flex items-center gap-3 font-bold max-[620px]:text-[0.85rem]" href="/"><span class="text-ui-text-link text-[1.55rem] transition-transform duration-[180ms] ease-out group-hover:-translate-x-1 max-[620px]:hidden" aria-hidden="true">←</span> Back to home</a>
	</header>

	<div class="orb orb-left" aria-hidden="true"><span></span><i></i></div>
	<div class="orb orb-right" aria-hidden="true"><span></span><i></i></div>
	<svg class="botanical botanical-left" viewBox="0 0 300 480" aria-hidden="true">
		<path d="M18 470C74 350 96 210 70 72M72 248C38 215 20 177 24 131C67 157 86 195 72 248ZM65 350C111 313 161 301 214 315C183 361 132 376 65 350Z" />
		<path d="M67 365C123 269 165 169 190 62M128 255C169 226 205 218 240 227C214 265 176 276 128 255Z" />
	</svg>
	<svg class="botanical botanical-right" viewBox="0 0 330 500" aria-hidden="true">
		<path d="M305 488C270 365 230 235 188 93M238 255C263 198 295 165 329 153C333 214 302 249 238 255ZM264 353C204 312 150 302 101 322C140 367 194 377 264 353Z" />
		<path d="M271 412C211 326 156 229 110 119M184 261C136 236 91 231 50 247C88 284 132 289 184 261Z" />
	</svg>

	<main class="relative z-3 grid min-h-[calc(100svh-92px)] place-items-center px-6 pt-[26px] pb-[72px] max-[620px]:min-h-[calc(100svh-74px)] max-[620px]:px-4 max-[620px]:pt-[18px] max-[620px]:pb-[38px]">
		<section class="w-[min(100%,570px)] rounded-[18px] border border-ui-border-default bg-ui-bg-elevated/97 px-[clamp(28px,5vw,52px)] pt-[clamp(34px,5vw,58px)] pb-9 shadow-[0_24px_65px_color-mix(in_srgb,var(--color-primary)_12%,transparent)] max-[620px]:px-[22px] max-[620px]:pt-[34px] max-[620px]:pb-7" aria-labelledby="login-title">
			<p class="mb-[18px] text-center text-[0.82rem] font-extrabold tracking-[0.25em] text-ui-text-link uppercase">Welcome back</p>
			<h1 class="m-0 text-center font-[Georgia,'Times_New_Roman',serif] text-[clamp(2rem,4vw,2.75rem)] leading-[1.05] tracking-[-0.045em]" id="login-title">Log in to CCTV Designer</h1>
			<p class="mt-[14px] mb-9 text-center text-[1.05rem] text-ui-text-secondary max-[620px]:mb-[30px]">Continue planning your CCTV system.</p>

			<form class="flex flex-col" method="POST">
				{#if data.passwordChanged}
					<p class="mt-[14px] mb-9 text-center text-[1.05rem] text-ui-text-secondary max-[620px]:mb-[30px]" role="status">Your password was changed. Sign in with your new password.</p>
				{/if}
				{#if form?.message}
					<div class="mb-[22px] rounded-[9px] border border-ui-error/30 bg-ui-error-bg px-[14px] py-3 text-[0.9rem] leading-[1.4] text-ui-error" role="alert">
						{form.message}
						{#if 'reason' in form && typeof form.reason === 'string'}<p>{form.reason}</p>{/if}
					</div>
				{/if}

				<label class="mb-[9px] text-[0.92rem] font-[750]" for="identifier">Username or email</label>
				<input
					class="h-[54px] w-full rounded-[10px] border border-ui-border-default bg-ui-bg-elevated px-4 text-ui-text-primary outline-none transition-[border-color,box-shadow] duration-[160ms] focus:border-ui-border-focus focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-border-focus)_18%,transparent)]"
					id="identifier"
					name="identifier"
					type="text"
					autocomplete="username"
					value={form?.identifier ?? ''}
					required
				/>

				<label class="mt-6 mb-[9px] text-[0.92rem] font-[750]" for="password">Password</label>
				<div class="relative">
					<input
						class="h-[54px] w-full rounded-[10px] border border-ui-border-default bg-ui-bg-elevated pl-4 pr-[54px] text-ui-text-primary outline-none transition-[border-color,box-shadow] duration-[160ms] focus:border-ui-border-focus focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-border-focus)_18%,transparent)]"
						id="password"
						name="password"
						type={showPassword ? 'text' : 'password'}
						autocomplete="current-password"
						required
					/>
					<button
						type="button"
						class="absolute top-1/2 right-[7px] grid h-[42px] w-[42px] -translate-y-1/2 cursor-pointer place-items-center rounded-lg border-0 bg-transparent text-ui-text-muted hover:bg-ui-interactive-hover hover:text-ui-text-primary"
						onclick={() => (showPassword = !showPassword)}
						aria-label={showPassword ? 'Hide password' : 'Show password'}
						aria-pressed={showPassword}
					>
						{#if showPassword}
							<svg class="w-[22px] fill-none stroke-current stroke-[1.8] [stroke-linecap:round] [stroke-linejoin:round]" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 10.7a2 2 0 002.7 2.7M9.9 4.2A10.4 10.4 0 0112 4c5.5 0 9 5.5 9 5.5a15.6 15.6 0 01-2.3 2.8M6.6 6.6A15.5 15.5 0 003 9.5S6.5 15 12 15c1 0 2-.2 2.9-.5" /></svg>
						{:else}
							<svg class="w-[22px] fill-none stroke-current stroke-[1.8] [stroke-linecap:round] [stroke-linejoin:round]" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12s3.5-5.5 9-5.5 9 5.5 9 5.5-3.5 5.5-9 5.5S3 12 3 12Z" /><circle cx="12" cy="12" r="2.5" /></svg>
						{/if}
					</button>
				</div>

				<div class="mt-6 flex items-center justify-between gap-5 max-[620px]:flex-col max-[620px]:items-start max-[620px]:gap-[14px]">
					<label class="inline-flex cursor-pointer items-center gap-[10px]">
						<input class="m-0 h-5 w-5 accent-ui-primary" type="checkbox" name="remember" checked={form?.remember ?? false} />
						<span>Remember me</span>
					</label>
					<a class="font-bold text-ui-accent underline underline-offset-[3px]" href="/forgot-password">Forgot password?</a>
				</div>

				<button class="mt-7 h-[58px] cursor-pointer rounded-[10px] border-0 bg-ui-accent font-[Georgia,'Times_New_Roman',serif] text-[1.25rem] font-bold text-ui-on-accent shadow-[0_12px_28px_color-mix(in_srgb,var(--color-accent)_24%,transparent)] transition-[transform,box-shadow] duration-[180ms] hover:-translate-y-0.5 hover:shadow-[0_15px_32px_color-mix(in_srgb,var(--color-accent)_32%,transparent)]" type="submit">Log in</button>
			</form>

			<p class="mt-[34px] border-t border-ui-border-subtle pt-7 text-center">New here? <a class="font-bold text-ui-accent underline underline-offset-[3px]" href="/register">Create an account</a></p>
		</section>
	</main>
</div>
