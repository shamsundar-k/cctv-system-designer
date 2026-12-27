<script lang="ts">
	import type { PageProps } from './$types';
	import PasswordInput from '#lib/auth/PasswordInput.svelte';
	import LoginDecorations from './LoginDecorations.svelte';
	import LoginHeader from './LoginHeader.svelte';
	import './login.css';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Log in — CCTV Designer</title>
	<meta name="description" content="Log in to continue planning your CCTV system." />
</svelte:head>

<div class="login-page relative min-h-svh overflow-hidden bg-ui-bg-page text-ui-text-primary isolate">
	<LoginHeader />
	<LoginDecorations />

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
				<PasswordInput />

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
