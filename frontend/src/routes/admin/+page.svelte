<script lang="ts">
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();

	const actionLabels: Record<string, string> = {
		bootstrap_admin: 'Bootstrapped administrator',
		update_user_access: 'Updated user access'
	};

	function formatDate(value: string | Date) {
		return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
	}
</script>

<svelte:head><title>Admin overview — CCTV Designer</title></svelte:head>

<section class="page-heading">
	<div><p class="eyebrow">System administration</p><h1>Overview</h1><p>Manage access and review important administrative activity.</p></div>
	<a class="primary-action" href="/admin/users">Manage users</a>
</section>

<section class="summary-grid" aria-label="Account summary">
	<article><span>Total accounts</span><strong>{data.summary.totalUsers}</strong></article>
	<article><span>Active accounts</span><strong>{data.summary.activeUsers}</strong></article>
	<article><span>Administrators</span><strong>{data.summary.administrators}</strong></article>
</section>

<section class="panel">
	<div class="panel-heading"><h2>Recent administrative activity</h2><a href="/admin/audit-log">View audit log</a></div>
	{#if data.recentActivity.length}
		<ul class="activity-list">
			{#each data.recentActivity as entry}
				<li><div><strong>{actionLabels[entry.action] ?? entry.action}</strong><span>{entry.actorUsername ?? 'System'} → {entry.targetUsername ?? 'Unknown account'}</span></div><time>{formatDate(entry.createdAt)}</time></li>
			{/each}
		</ul>
	{:else}<p class="empty-state">No administrative activity has been recorded yet.</p>{/if}
</section>

<style>
	.page-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; margin-bottom: 32px; }
	.eyebrow { margin: 0 0 8px; color: var(--color-text-link); font-size: .78rem; font-weight: 800; letter-spacing: .18em; text-transform: uppercase; }
	h1 { margin: 0; font-family: Georgia, serif; font-size: clamp(2.5rem, 5vw, 4rem); letter-spacing: -.045em; }
	.page-heading p:last-child { margin: 10px 0 0; color: var(--color-text-secondary); }
	.primary-action { padding: 12px 20px; border-radius: 9px; background: var(--color-accent); color: var(--color-on-accent); font-weight: 750; white-space: nowrap; }
	.summary-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; margin-bottom: 28px; }
	.summary-grid article, .panel { border: 1px solid var(--color-border-default); border-radius: 16px; background: var(--color-bg-elevated); }
	.summary-grid article { display: flex; min-height: 142px; flex-direction: column; justify-content: space-between; padding: 24px; color: var(--color-text-secondary); }
	.summary-grid strong { color: var(--color-primary); font-family: Georgia, serif; font-size: 2.7rem; }
	.panel { padding: 26px; }
	.panel-heading { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding-bottom: 18px; border-bottom: 1px solid var(--color-border-subtle); }
	h2 { margin: 0; font-size: 1.25rem; }
	.panel-heading a { color: var(--color-text-link); font-weight: 750; }
	.activity-list { margin: 0; padding: 0; list-style: none; }
	.activity-list li { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 17px 0; border-bottom: 1px solid var(--color-border-subtle); }
	.activity-list li:last-child { border: 0; padding-bottom: 0; }
	.activity-list div { display: grid; gap: 5px; }
	.activity-list span, time, .empty-state { color: var(--color-text-secondary); font-size: .9rem; }
	.empty-state { margin: 26px 0 0; }
	@media (max-width: 640px) { .page-heading { align-items: stretch; flex-direction: column; } .primary-action { text-align: center; } .summary-grid { grid-template-columns: 1fr; } .summary-grid article { min-height: 110px; } .activity-list li { align-items: flex-start; flex-direction: column; gap: 8px; } }
</style>
