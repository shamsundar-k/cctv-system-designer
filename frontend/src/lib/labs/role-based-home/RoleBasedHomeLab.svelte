<script lang="ts">
	import { homeForRole } from '#lib/auth/home.ts';
	import ProjectDashboard from '#lib/projects/ProjectDashboard.svelte';

	const sampleProjects = [
		{ name: 'Westfield Warehouse', site: 'Loading bays and perimeter', status: 'In progress' },
		{ name: 'Central Office', site: 'Lobby and visitor entrances', status: 'Draft' }
	];

	let role = $state<App.UserRole>('admin');
	let showSamples = $state(true);
	const destination = $derived(homeForRole(role));
</script>

<h1 class="font-serif text-4xl font-bold tracking-tight">Role-based home</h1>
<p class="mt-2 text-ui-text-secondary">
	Preview where each role lands after sign-in. This simulation uses sample projects and resets when you reload.
</p>

<div class="my-6 flex flex-wrap items-end gap-4 rounded-xl border border-ui-border-default bg-ui-bg-elevated p-4">
	<fieldset>
		<legend class="text-sm font-bold">Preview role</legend>
		<div class="flex flex-wrap gap-x-4">
			<label class="flex min-h-[42px] items-center gap-2 text-sm">
				<input type="radio" name="preview-role" value="admin" bind:group={role} class="accent-ui-primary" />
				Administrator
			</label>
			<label class="flex min-h-[42px] items-center gap-2 text-sm">
				<input type="radio" name="preview-role" value="user" bind:group={role} class="accent-ui-primary" />
				Regular user
			</label>
		</div>
	</fieldset>
	{#if role === 'user'}
		<label class="flex min-h-[42px] items-center gap-2 text-sm font-bold">
			<input type="checkbox" bind:checked={showSamples} class="accent-ui-primary" />
			Show sample projects
		</label>
	{/if}
	<p class="self-center text-sm text-ui-text-secondary" role="status">
		Sign-in destination <code class="font-bold text-ui-text-primary">{destination}</code>
	</p>
</div>

{#if destination === '/admin'}
	<section class="rounded-xl border border-ui-border-default bg-ui-bg-elevated p-6" aria-labelledby="management-heading">
		<h2 id="management-heading" class="font-serif text-3xl font-bold tracking-tight">Management portal</h2>
		<p class="mt-2 text-ui-text-secondary">Manage user access, maintain the camera catalog, and review the audit log.</p>
		<a class="mt-4 inline-flex min-h-[42px] items-center rounded-lg bg-ui-accent px-4 font-bold text-ui-on-accent hover:underline" href={destination}>
			Open management portal
		</a>
	</section>
{:else}
	<ProjectDashboard projects={showSamples ? sampleProjects : []} catalogHref="/dashboard/camera-catalog" heading="h2" />
{/if}
