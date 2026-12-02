<script lang="ts">
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();

	function formatDate(value: string | Date) {
		return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value));
	}
</script>

<svelte:head><title>User management — CCTV Designer</title></svelte:head>

<section class="page-heading">
	<div><p class="eyebrow">Access control</p><h1>User management</h1><p>Assign administrator access and activate or suspend accounts.</p></div>
	<span class="account-count">{data.users.length} account{data.users.length === 1 ? '' : 's'}</span>
</section>

{#if form?.message}<div class:success={form.success} class="notice" role="status">{form.message}</div>{/if}

<div class="table-wrap">
	<table>
		<thead><tr><th>Account</th><th>Joined</th><th>Role and status</th><th><span class="sr-only">Actions</span></th></tr></thead>
		<tbody>
			{#each data.users as user}
				<tr class:inactive={!user.isActive}>
					<td><strong>{user.username}</strong><span>{user.email ?? 'No email address'}</span>{#if user.id === data.user.id}<em>Current account</em>{/if}</td>
					<td><time>{formatDate(user.createdAt)}</time></td>
					<td colspan="2">
						<form method="POST" action="?/updateAccess" class="access-form">
							<input type="hidden" name="userId" value={user.id} />
							<label><span>Role</span><select name="role" disabled={user.id === data.user.id} aria-label={`Role for ${user.username}`}><option value="user" selected={user.role === 'user'}>User</option><option value="admin" selected={user.role === 'admin'}>Admin</option></select></label>
							<label class="status-toggle"><input type="checkbox" name="isActive" checked={user.isActive} disabled={user.id === data.user.id} /><span>Active</span></label>
							<button type="submit" disabled={user.id === data.user.id}>Save</button>
						</form>
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>

<style>
	.page-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; margin-bottom: 28px; }
	.eyebrow { margin: 0 0 8px; color: var(--color-text-link); font-size: .78rem; font-weight: 800; letter-spacing: .18em; text-transform: uppercase; }
	h1 { margin: 0; font-family: Georgia, serif; font-size: clamp(2.5rem, 5vw, 4rem); letter-spacing: -.045em; }
	.page-heading p:last-child { margin: 10px 0 0; color: var(--color-text-secondary); }
	.account-count { color: var(--color-text-secondary); font-weight: 700; white-space: nowrap; }
	.notice { margin-bottom: 20px; padding: 13px 16px; border: 1px solid color-mix(in srgb, #b42318 35%, transparent); border-radius: 9px; background: color-mix(in srgb, #b42318 8%, var(--color-bg-elevated)); color: #8f1d15; }
	.notice.success { border-color: color-mix(in srgb, var(--color-primary) 35%, transparent); background: color-mix(in srgb, var(--color-primary) 8%, var(--color-bg-elevated)); color: var(--color-primary); }
	.table-wrap { overflow-x: auto; border: 1px solid var(--color-border-default); border-radius: 16px; background: var(--color-bg-elevated); }
	table { width: 100%; border-collapse: collapse; text-align: left; }
	th { padding: 15px 18px; border-bottom: 1px solid var(--color-border-default); color: var(--color-text-secondary); font-size: .76rem; letter-spacing: .08em; text-transform: uppercase; }
	td { padding: 18px; border-bottom: 1px solid var(--color-border-subtle); vertical-align: middle; }
	tbody tr:last-child td { border-bottom: 0; }
	tr.inactive { background: color-mix(in srgb, var(--color-bg-subtle) 60%, transparent); opacity: .78; }
	td:first-child strong, td:first-child span { display: block; }
	td:first-child span, time { margin-top: 4px; color: var(--color-text-secondary); font-size: .88rem; }
	em { display: inline-block; margin-top: 7px; padding: 3px 7px; border-radius: 99px; background: var(--color-selected-bg); color: var(--color-primary); font-size: .7rem; font-style: normal; font-weight: 800; }
	.access-form { display: flex; align-items: flex-end; justify-content: flex-end; gap: 14px; }
	.access-form label:not(.status-toggle) { display: grid; gap: 5px; color: var(--color-text-secondary); font-size: .75rem; font-weight: 700; }
	select { min-width: 105px; height: 42px; padding: 0 10px; border: 1px solid var(--color-border-default); border-radius: 8px; background: var(--color-bg-surface); color: var(--color-text-primary); font: inherit; }
	.status-toggle { display: flex; height: 42px; align-items: center; gap: 7px; font-size: .9rem; font-weight: 700; }
	.status-toggle input { width: 17px; height: 17px; accent-color: var(--color-primary); }
	button { height: 42px; padding: 0 17px; border: 0; border-radius: 8px; background: var(--color-accent); color: var(--color-on-accent); cursor: pointer; font: inherit; font-weight: 750; }
	button:disabled, select:disabled, input:disabled { cursor: not-allowed; opacity: .55; }
	.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; }
	@media (max-width: 720px) { .page-heading { align-items: flex-start; flex-direction: column; } th:nth-child(2), td:nth-child(2) { display: none; } .access-form { align-items: stretch; flex-direction: column; } .status-toggle { height: auto; } button { width: 100%; } }
</style>
