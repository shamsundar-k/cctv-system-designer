<script lang="ts">
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
	let showPasswords = $state(false);
</script>

<svelte:head>
	<title>Create an account — CCTV Designer</title>
	<meta
		name="description"
		content="Create your CCTV Designer account and start planning your surveillance system."
	/>
</svelte:head>

<div class="register-page">
	<header class="register-header">
		<a class="register-brand" href="/" aria-label="CCTV Designer home">
			<span class="brand-mark" aria-hidden="true"></span>
			<span>CCTV <strong>Designer</strong></span>
		</a>
		<a class="back-link" href="/"><span aria-hidden="true">←</span> Back to home</a>
	</header>

	<div class="decor decor-left" aria-hidden="true"></div>
	<div class="decor decor-right" aria-hidden="true"></div>

	<main>
		<section class="register-card" aria-labelledby="register-title">
			<div class="intro">
				<p class="eyebrow">Get started</p>
				<h1 id="register-title">Create your account</h1>
				<p>Plan smarter CCTV systems in one focused workspace.</p>
			</div>

			<form method="POST">
				{#if form?.message}
					<div class="form-error" role="alert">{form.message}</div>
				{/if}

				<div class="field-row">
					<div class="field">
						<label for="username">Username</label>
						<input
							class:invalid={form?.fieldErrors?.username}
							id="username"
							name="username"
							type="text"
							autocomplete="username"
							value={form?.username ?? ''}
							aria-describedby={form?.fieldErrors?.username ? 'username-error' : undefined}
							aria-invalid={form?.fieldErrors?.username ? 'true' : undefined}
							minlength="3"
							maxlength="100"
							required
						/>
						{#if form?.fieldErrors?.username}
							<p class="field-error" id="username-error">{form.fieldErrors.username}</p>
						{/if}
					</div>

					<div class="field">
						<label for="email">Email address</label>
						<input
							class:invalid={form?.fieldErrors?.email}
							id="email"
							name="email"
							type="email"
							autocomplete="email"
							value={form?.email ?? ''}
							aria-describedby={form?.fieldErrors?.email ? 'email-error' : undefined}
							aria-invalid={form?.fieldErrors?.email ? 'true' : undefined}
							maxlength="255"
							required
						/>
						{#if form?.fieldErrors?.email}
							<p class="field-error" id="email-error">{form.fieldErrors.email}</p>
						{/if}
					</div>
				</div>

				<div class="field-row">
					<div class="field">
						<label for="password">Password</label>
						<div class="password-field">
							<input
								class:invalid={form?.fieldErrors?.password}
								id="password"
								name="password"
								type={showPasswords ? 'text' : 'password'}
								autocomplete="new-password"
								aria-describedby={form?.fieldErrors?.password ? 'password-error' : 'password-hint'}
								aria-invalid={form?.fieldErrors?.password ? 'true' : undefined}
								minlength="8"
								maxlength="128"
								required
							/>
							<button
								type="button"
								class="password-toggle"
								onclick={() => (showPasswords = !showPasswords)}
								aria-label={showPasswords ? 'Hide passwords' : 'Show passwords'}
								aria-pressed={showPasswords}
							>
								{#if showPasswords}
									<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 10.7a2 2 0 002.7 2.7M9.9 4.2A10.4 10.4 0 0112 4c5.5 0 9 5.5 9 5.5a15.6 15.6 0 01-2.3 2.8M6.6 6.6A15.5 15.5 0 003 9.5S6.5 15 12 15c1 0 2-.2 2.9-.5" /></svg>
								{:else}
									<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12s3.5-5.5 9-5.5 9 5.5 9 5.5-3.5 5.5-9 5.5S3 12 3 12Z" /><circle cx="12" cy="12" r="2.5" /></svg>
								{/if}
							</button>
						</div>
						{#if form?.fieldErrors?.password}
							<p class="field-error" id="password-error">{form.fieldErrors.password}</p>
						{:else}
							<p class="field-hint" id="password-hint">At least 8 characters</p>
						{/if}
					</div>

					<div class="field">
						<label for="confirmPassword">Confirm password</label>
						<input
							class:invalid={form?.fieldErrors?.confirmPassword}
							id="confirmPassword"
							name="confirmPassword"
							type={showPasswords ? 'text' : 'password'}
							autocomplete="new-password"
							aria-describedby={form?.fieldErrors?.confirmPassword ? 'confirm-error' : undefined}
							aria-invalid={form?.fieldErrors?.confirmPassword ? 'true' : undefined}
							minlength="8"
							maxlength="128"
							required
						/>
						{#if form?.fieldErrors?.confirmPassword}
							<p class="field-error" id="confirm-error">{form.fieldErrors.confirmPassword}</p>
						{/if}
					</div>
				</div>

				<button class="register-button" type="submit">Create account <span aria-hidden="true">→</span></button>
			</form>

			<p class="login-copy">Already have an account? <a href="/login">Log in</a></p>
		</section>
	</main>
</div>

<style>
	.register-page { position: relative; min-height: 100svh; overflow: hidden; background: var(--color-bg-page); color: var(--color-text-primary); isolation: isolate; }
	.register-header { position: relative; z-index: 3; display: flex; min-height: 84px; align-items: center; justify-content: space-between; padding: 0 clamp(24px, 7vw, 108px); }
	.register-brand { display: inline-flex; align-items: center; gap: 13px; font-size: clamp(1.2rem, 2vw, 1.6rem); font-weight: 650; letter-spacing: -.05em; }
	.register-brand strong { font-weight: 800; }
	.brand-mark { position: relative; display: grid; width: 43px; height: 43px; place-items: center; border-radius: 50%; background: repeating-conic-gradient(from 5deg, var(--color-primary) 0 34deg, transparent 34deg 48deg); }
	.brand-mark::after { width: 15px; height: 15px; border-radius: 50%; content: ''; background: var(--color-bg-page); }
	.back-link { display: inline-flex; align-items: center; gap: 10px; font-weight: 700; }
	.back-link span { color: var(--color-text-link); font-size: 1.4rem; transition: transform 180ms ease; }
	.back-link:hover span { transform: translateX(-4px); }
	main { position: relative; z-index: 2; display: grid; min-height: calc(100svh - 84px); place-items: center; padding: 24px 24px 64px; }
	.register-card { width: min(100%, 760px); padding: clamp(32px, 5vw, 50px); border: 1px solid var(--color-border-default); border-radius: 20px; background: color-mix(in srgb, var(--color-bg-elevated) 97%, transparent); box-shadow: 0 24px 65px color-mix(in srgb, var(--color-primary) 12%, transparent); }
	.intro { margin-bottom: 32px; text-align: center; }
	.eyebrow { margin: 0 0 13px; color: var(--color-text-link); font-size: .78rem; font-weight: 800; letter-spacing: .24em; text-transform: uppercase; }
	h1 { margin: 0; font-family: Georgia, 'Times New Roman', serif; font-size: clamp(2rem, 4vw, 2.65rem); letter-spacing: -.045em; line-height: 1.05; }
	.intro > p:last-child { margin: 13px 0 0; color: var(--color-text-secondary); }
	form { display: flex; flex-direction: column; gap: 24px; }
	.field-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 22px; }
	.field { min-width: 0; }
	.field label { display: block; margin: 0 0 8px; font-size: .9rem; font-weight: 750; }
	input { width: 100%; height: 52px; padding: 0 15px; border: 1px solid var(--color-border-default); border-radius: 10px; outline: 0; background: var(--color-bg-elevated); color: var(--color-text-primary); font: inherit; transition: border-color 160ms ease, box-shadow 160ms ease; }
	input:focus { border-color: var(--color-border-focus); box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-border-focus) 18%, transparent); }
	input.invalid { border-color: var(--color-error); }
	.password-field { position: relative; }
	.password-field input { padding-right: 52px; }
	.password-toggle { position: absolute; top: 50%; right: 6px; display: grid; width: 40px; height: 40px; place-items: center; border: 0; border-radius: 8px; background: transparent; color: var(--color-text-muted); cursor: pointer; transform: translateY(-50%); }
	.password-toggle:hover { background: var(--color-interactive-hover); color: var(--color-text-primary); }
	.password-toggle svg { width: 21px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.8; }
	.field-error, .field-hint { margin: 7px 2px 0; font-size: .8rem; line-height: 1.35; }
	.field-error { color: var(--color-error); }
	.field-hint { color: var(--color-text-muted); }
	.form-error { padding: 12px 14px; border: 1px solid color-mix(in srgb, var(--color-error) 30%, transparent); border-radius: 9px; background: var(--color-error-bg); color: var(--color-error); font-size: .9rem; line-height: 1.4; }
	.register-button { display: flex; height: 56px; align-items: center; justify-content: center; gap: 18px; margin-top: 2px; border: 0; border-radius: 10px; background: var(--color-accent); color: var(--color-on-accent); box-shadow: 0 12px 28px color-mix(in srgb, var(--color-accent) 24%, transparent); cursor: pointer; font-family: Georgia, 'Times New Roman', serif; font-size: 1.2rem; font-weight: 700; transition: transform 180ms ease, box-shadow 180ms ease; }
	.register-button:hover { box-shadow: 0 15px 32px color-mix(in srgb, var(--color-accent) 32%, transparent); transform: translateY(-2px); }
	.login-copy { margin: 28px 0 0; padding-top: 24px; border-top: 1px solid var(--color-border-subtle); text-align: center; }
	.login-copy a { color: var(--color-text-link); font-weight: 750; text-decoration: underline; text-underline-offset: 3px; }
	.decor { position: absolute; z-index: 0; border-radius: 50%; background: color-mix(in srgb, var(--color-bg-subtle) 82%, transparent); }
	.decor::after { position: absolute; border: 1px solid color-mix(in srgb, var(--color-primary) 34%, transparent); border-radius: 50%; content: ''; inset: -26px; }
	.decor-left { top: 220px; left: -190px; width: 330px; height: 330px; }
	.decor-right { right: -145px; bottom: -105px; width: 280px; height: 280px; }
	:global(:focus-visible) { outline: 3px solid var(--color-border-focus); outline-offset: 3px; }
	@media (max-width: 680px) {
		.register-header { min-height: 72px; padding: 0 18px; }
		.register-brand { gap: 9px; font-size: 1.08rem; }
		.brand-mark { width: 35px; height: 35px; }
		.back-link { font-size: .84rem; }
		.back-link span { display: none; }
		main { min-height: calc(100svh - 72px); padding: 16px 14px 36px; }
		.register-card { padding: 32px 21px 26px; }
		.intro { margin-bottom: 28px; }
		.field-row { grid-template-columns: 1fr; gap: 20px; }
		form { gap: 20px; }
		.decor { opacity: .55; }
	}
</style>
