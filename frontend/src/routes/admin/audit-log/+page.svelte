<script lang="ts">
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();

	const actionLabels: Record<string, string> = {
		update_user_access: 'User access updated',
		bootstrap_admin: 'Administrator bootstrapped',
		approve_registration: 'Registration approved',
		reject_registration: 'Registration rejected',
		issue_password_reset: 'Password reset issued'
	};
	function formatDate(value: string | Date) {
		return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium' }).format(new Date(value));
	}
	function describe(action: string, details: Record<string, unknown>) {
		if (action === 'reject_registration' && typeof details.reason === 'string') return details.reason;
		if (action === 'issue_password_reset') {
			return details.reissued ? 'Temporary password replaced' : 'Temporary password issued';
		}
		if (action !== 'update_user_access') return null;
		const role = details.previousRole !== details.newRole ? `${details.previousRole} → ${details.newRole}` : null;
		const status = details.previousStatus !== details.newStatus ? `${details.previousStatus} → ${details.newStatus}` : null;
		return [role, status].filter(Boolean).join(' · ') || 'No access values changed';
	}
</script>

<svelte:head><title>Audit log — CCTV Designer</title></svelte:head>

<section class="page-heading"><p class="eyebrow">Accountability</p><h1>Audit log</h1><p>The latest 200 administrative access changes, newest first.</p></section>

<div class="audit-panel">
	{#if data.entries.length}
		<ol>
			{#each data.entries as entry}
				<li>
					<span class="timeline-dot" aria-hidden="true"></span>
				<div class="entry-main">
					<strong>{actionLabels[entry.action] ?? entry.action}</strong>
					<p><b>{entry.actorUsername ?? 'System'}</b> → <b>{entry.targetUsername ?? 'a deleted account'}</b></p>
					{#if describe(entry.action, entry.details)}<small>{describe(entry.action, entry.details)}</small>{/if}
				</div>
					<time>{formatDate(entry.createdAt)}</time>
				</li>
			{/each}
		</ol>
	{:else}<p class="empty-state">No administrative activity has been recorded yet.</p>{/if}
</div>

<style>
	.page-heading { margin-bottom: 28px; }
	.eyebrow { margin: 0 0 8px; color: var(--color-text-link); font-size: .78rem; font-weight: 800; letter-spacing: .18em; text-transform: uppercase; }
	h1 { margin: 0; font-family: Georgia, serif; font-size: clamp(2.5rem, 5vw, 4rem); letter-spacing: -.045em; }
	.page-heading p:last-child { margin: 10px 0 0; color: var(--color-text-secondary); }
	.audit-panel { padding: 8px 26px; border: 1px solid var(--color-border-default); border-radius: 16px; background: var(--color-bg-elevated); }
	ol { margin: 0; padding: 0; list-style: none; }
	li { position: relative; display: grid; grid-template-columns: 1fr auto; gap: 20px; padding: 22px 0 22px 27px; border-bottom: 1px solid var(--color-border-subtle); }
	li:last-child { border: 0; }
	.timeline-dot { position: absolute; top: 28px; left: 0; width: 10px; height: 10px; border-radius: 50%; background: var(--color-accent); box-shadow: 0 0 0 5px color-mix(in srgb, var(--color-accent) 14%, transparent); }
	.entry-main { display: grid; gap: 6px; }
	p { margin: 0; color: var(--color-text-secondary); }
	b { color: var(--color-text-primary); }
	small, time, .empty-state { color: var(--color-text-secondary); font-size: .82rem; }
	time { white-space: nowrap; }
	.empty-state { margin: 22px 0; }
	@media (max-width: 640px) { .audit-panel { padding: 4px 18px; } li { grid-template-columns: 1fr; gap: 9px; } time { grid-column: 1; } }
</style>
