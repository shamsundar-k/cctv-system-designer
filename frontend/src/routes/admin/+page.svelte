<script lang="ts">
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();

	const actionLabels: Record<string, string> = {
		bootstrap_admin: 'Bootstrapped administrator',
		update_user_access: 'Updated user access',
		approve_registration: 'Approved registration',
		reject_registration: 'Rejected registration',
		issue_password_reset: 'Issued password reset'
	};

	function formatDate(value: string | Date) {
		return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
	}
</script>

<svelte:head><title>Admin overview — CCTV Designer</title></svelte:head>

<header class="page-heading">
	<p class="eyebrow">System administration</p>
	<h1>Overview</h1>
</header>

<section class="summary-grid" aria-label="Management summaries">
	<article class="panel management-card" aria-labelledby="users-heading">
		<h2 id="users-heading">Users</h2>
		<dl class="metrics">
			<div><dt>Total accounts</dt><dd>{data.users.totalUsers}</dd></div>
			<div><dt>Active accounts</dt><dd>{data.users.activeUsers}</dd></div>
			<div><dt>Active administrators</dt><dd>{data.users.administrators}</dd></div>
		</dl>
		<a class="management-link" href="/admin/users">Manage users <span aria-hidden="true">→</span></a>
	</article>
	<article class="panel management-card" aria-labelledby="cameras-heading">
		<h2 id="cameras-heading">Cameras</h2>
		<dl class="metrics">
			<div><dt>Active camera models</dt><dd>{data.cameras.activeModels}</dd></div>
			<div><dt>Inactive camera models</dt><dd>{data.cameras.inactiveModels}</dd></div>
		</dl>
		<a class="management-link" href="/admin/camera-management">Manage camera catalog <span aria-hidden="true">→</span></a>
	</article>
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
	.page-heading { margin-bottom: 32px; }
	.eyebrow { margin: 0 0 8px; color: var(--color-text-link); font-size: .78rem; font-weight: 800; letter-spacing: .18em; text-transform: uppercase; }
	h1 { margin: 0; font-family: Georgia, serif; font-size: clamp(2.5rem, 5vw, 4rem); letter-spacing: -.045em; }
	.summary-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; margin-bottom: 28px; }
	.panel { padding: clamp(18px, 3vw, 26px); border: 1px solid var(--color-border-default); border-radius: 16px; background: var(--color-bg-elevated); }
	.management-card { display: flex; flex-direction: column; }
	.metrics { display: flex; flex-wrap: wrap; gap: 16px 24px; margin: 18px 0; }
	.metrics > div { display: grid; align-content: start; gap: 4px; }
	.metrics dt { color: var(--color-text-secondary); font-size: .875rem; }
	.metrics dd { margin: 0; color: var(--color-primary); font-family: Georgia, serif; font-size: 2rem; line-height: 1.15; }
	.management-link { display: inline-flex; min-height: 44px; align-items: center; align-self: flex-start; gap: 10px; margin-top: auto; padding: 8px 14px; border: 1px solid var(--color-border-default); border-radius: 9px; color: var(--color-text-link); font-weight: 750; }
	.management-link:hover { background: var(--color-interactive-hover); }
	.panel-heading { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 20px; padding-bottom: 18px; border-bottom: 1px solid var(--color-border-subtle); }
	h2 { margin: 0; font-size: 1.25rem; }
	.panel-heading a { color: var(--color-text-link); font-weight: 750; }
	.activity-list { margin: 0; padding: 0; list-style: none; }
	.activity-list li { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 17px 0; border-bottom: 1px solid var(--color-border-subtle); }
	.activity-list li:last-child { border: 0; padding-bottom: 0; }
	.activity-list div { display: grid; gap: 5px; }
	.activity-list span, time, .empty-state { color: var(--color-text-secondary); font-size: .9rem; }
	.empty-state { margin: 26px 0 0; }
	@media (max-width: 640px) { .summary-grid { grid-template-columns: 1fr; } .activity-list li { align-items: flex-start; flex-direction: column; gap: 8px; } }
</style>
