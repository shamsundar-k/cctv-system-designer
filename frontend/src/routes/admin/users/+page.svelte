<script lang="ts">
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();

	function formatDate(value: string | Date) {
		return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value));
	}

	function formatExpiry(value: string | Date) {
		return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
	}

	const resetLabels = {
		pending: 'Awaiting review',
		issued: 'Temporary password issued',
		in_progress: 'Password change in progress',
		expired: 'Expired'
	};
</script>

<svelte:head><title>User management — CCTV Designer</title></svelte:head>

<section class="page-heading">
	<div><p class="eyebrow">Access control</p><h1>User management</h1><p>Review registrations, reset passwords, and manage account access.</p></div>
	<span class="account-count">{data.users.length} account{data.users.length === 1 ? '' : 's'}</span>
</section>

{#if form?.message}
	<div class:success={form.success} class="notice" role="status">
		{form.message}
		{#if form.temporaryPassword}
			<p>Share this temporary password privately with the verified account holder. It expires after 24 hours or when you issue a replacement.</p>
			<code>{form.temporaryPassword}</code>
		{/if}
	</div>
{/if}

<section class="queue" aria-labelledby="registrations">
	<h2 id="registrations">Pending registrations</h2>
	{#if data.pendingUsers.length}
		<ul>
			{#each data.pendingUsers as user (user.id)}
				<li>
					<div class="account"><strong>{user.username}</strong><span>{user.email ?? 'No email address'}</span><time>{formatDate(user.createdAt)}</time></div>
					<div class="queue-actions">
						<form method="POST" action="?/reviewRegistration">
							<input type="hidden" name="userId" value={user.id} />
							<button name="decision" value="approve" type="submit">Approve <span class="sr-only">{user.username}</span></button>
						</form>
						<form method="POST" action="?/reviewRegistration" class="queue-form rejection-form">
							<input type="hidden" name="userId" value={user.id} />
							<label for="reason-{user.id}">Rejection reason <span class="sr-only">for {user.username}</span></label>
							<textarea id="reason-{user.id}" name="reason" rows="4" maxlength="500" required></textarea>
							<button class="secondary" name="decision" value="reject" type="submit">Reject <span class="sr-only">{user.username}</span></button>
						</form>
					</div>
				</li>
			{/each}
		</ul>
	{:else}
		<p>No registrations awaiting review.</p>
	{/if}
</section>

<section class="queue" aria-labelledby="resets">
	<h2 id="resets">Password resets</h2>
	{#if data.resetRequests.length}
		<ul>
			{#each data.resetRequests as reset (reset.id)}
				<li>
					<div class="account">
						<strong>{reset.username}</strong><span>{reset.email ?? 'No email address'}</span>
						<span>{resetLabels[reset.resetStatus]} · Requested {formatDate(reset.requestedAt)}</span>
						{#if reset.expiresAt && reset.resetStatus === 'issued'}
							<span>Expires {formatExpiry(reset.expiresAt)}</span>
						{/if}
					</div>
					<form method="POST" action="?/issuePasswordReset" class="queue-form">
						<input type="hidden" name="userId" value={reset.userId} />
						<input type="hidden" name="requestId" value={reset.id} />
						<label class="verification">
							<input type="checkbox" name="identityVerified" required />
							I verified the account holder’s identity <span class="sr-only">for {reset.username}</span>
						</label>
						<button type="submit">
							{reset.resetStatus === 'pending' ? 'Issue temporary password' : 'Issue replacement'}
							<span class="sr-only">for {reset.username}</span>
						</button>
					</form>
				</li>
			{/each}
		</ul>
	{:else}
		<p>No open password resets.</p>
	{/if}
</section>

<h2 class="accounts-heading">All accounts</h2>
<div class="table-wrap">
	<table>
		<thead><tr><th>Account</th><th>Joined</th><th>Role and status</th><th><span class="sr-only">Actions</span></th></tr></thead>
		<tbody>
			{#each data.users as user}
				<tr class:inactive={!user.isActive}>
					<td><strong>{user.username}</strong><span>{user.email ?? 'No email address'}</span>{#if user.id === data.user.id}<em>Current account</em>{/if}</td>
					<td><time>{formatDate(user.createdAt)}</time></td>
					<td colspan="2">
						{#if user.approvalStatus === 'approved'}
							<form method="POST" action="?/updateAccess" class="access-form">
								<input type="hidden" name="userId" value={user.id} />
								<label><span>Role</span><select name="role" disabled={user.id === data.user.id} aria-label={`Role for ${user.username}`}><option value="user" selected={user.role === 'user'}>User</option><option value="admin" selected={user.role === 'admin'}>Admin</option></select></label>
								<label class="status-toggle"><input type="checkbox" name="isActive" checked={user.isActive} disabled={user.id === data.user.id} /><span>Active</span></label>
								<button type="submit" disabled={user.id === data.user.id}>Save</button>
							</form>
						{:else if user.approvalStatus === 'pending'}
							Awaiting approval
						{:else}
							<strong>Rejected</strong>
							<p class="reason">{user.rejectionReason}</p>
						{/if}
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
	.notice code { display: inline-block; padding: 6px 10px; border: 1px solid var(--color-border-default); border-radius: 6px; background: var(--color-bg-surface); color: var(--color-text-primary); overflow-wrap: anywhere; }
	.queue { margin-bottom: 20px; padding: clamp(16px, 3vw, 24px); border: 1px solid var(--color-border-default); border-radius: 16px; background: var(--color-bg-elevated); }
	h2 { margin: 0 0 12px; font-size: 1.25rem; font-weight: 750; }
	.queue > p, .account span { color: var(--color-text-secondary); }
	.queue ul { margin: 0; padding: 0; list-style: none; }
	.queue li { display: flex; justify-content: space-between; gap: 20px; padding: 16px 0; border-top: 1px solid var(--color-border-subtle); }
	.queue li:last-child { padding-bottom: 0; }
	.account { display: grid; align-content: start; gap: 3px; overflow-wrap: anywhere; }
	.queue-actions { display: flex; align-items: end; gap: 12px; }
	.queue-form { display: grid; justify-items: start; gap: 8px; }
	.queue-form label { font-size: .9rem; font-weight: 700; }
	.verification { display: flex; align-items: center; gap: 8px; }
	.verification input { width: 17px; height: 17px; accent-color: var(--color-primary); }
	.rejection-form { width: clamp(14rem, 36vw, 28rem); }
	.rejection-form textarea { width: 100%; resize: vertical; padding: 8px; border: 1px solid var(--color-border-default); border-radius: 8px; background: var(--color-bg-surface); color: var(--color-text-primary); font: inherit; }
	button.secondary { border: 1px solid var(--color-border-default); background: var(--color-bg-surface); color: var(--color-text-primary); }
	.accounts-heading { margin-top: 28px; }
	.reason { margin: 4px 0 0; white-space: pre-wrap; overflow-wrap: anywhere; }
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
	@media (max-width: 600px) {
		.queue li, .queue-actions { align-items: stretch; flex-direction: column; gap: 12px; }
		.queue-form { justify-items: stretch; }
		.rejection-form { width: 100%; }
	}
</style>
