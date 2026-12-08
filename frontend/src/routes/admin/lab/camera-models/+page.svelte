<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Camera models — CCTV Designer</title></svelte:head>

<header class="heading">
	<a href="/admin/lab">← Development labs</a>
	<h1>Camera models</h1>
	<p>Manage reusable camera specifications by make and model.</p>
	<nav class="catalog-links" aria-label="Catalog actions">
		<a href="/admin/lab/add-camera">Add camera model</a>
	</nav>
</header>

{#if form?.message}<p class="notice" role="status">{form.message}</p>{/if}

<section class="catalog" aria-labelledby="camera-model-catalog">
	<h2 id="camera-model-catalog">Model catalog</h2>
	{#if data.models.length}
		<div class="table-wrap">
			<table>
				<thead><tr><th scope="col">Make and model</th><th scope="col">Resolution</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead>
				<tbody>
					{#each data.models as model (model.id)}
						<tr>
							<td><strong>{model.model}</strong><span class="muted">{model.make_name}</span></td>
							<td>{model.resolution_x} × {model.resolution_y}<span class="muted">{Number(model.resolution_mp)} MP</span></td>
							<td><span class:active={model.is_active} class="status">{model.is_active ? 'Active' : 'Inactive'}</span></td>
							<td>
								<div class="actions">
									<a href={`/admin/lab/add-camera?edit=${model.id}`} aria-label={`Edit ${model.make_name} ${model.model}`}>Edit</a>
									<form method="POST" action="?/setStatus" use:enhance>
										<input type="hidden" name="id" value={model.id} />
										<input type="hidden" name="active" value={String(!model.is_active)} />
										<button aria-label={`${model.is_active ? 'Deactivate' : 'Activate'} ${model.make_name} ${model.model}`}>
											{model.is_active ? 'Deactivate' : 'Activate'}
										</button>
									</form>
								</div>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{:else}
		<p class="empty">No camera models have been added yet.</p>
	{/if}
</section>


<style>
	.heading { margin-bottom: 22px; }
	.heading a, .actions a { color: var(--color-text-link); font-weight: 700; }
	h1 { margin: 8px 0 2px; font-family: Georgia, serif; font-size: clamp(2.1rem, 5vw, 3.4rem); letter-spacing: -.04em; }
	.catalog-links { display: flex; flex-wrap: wrap; gap: 8px 18px; margin-top: 12px; }
	.heading p { margin: 0; color: var(--color-text-secondary); }
	.notice { margin: 0 0 18px; padding: 11px 14px; border: 1px solid var(--color-border-default); border-radius: 8px; background: var(--color-bg-elevated); }
	.catalog { min-width: 0; }
	h2 { margin: 0 0 10px; font-size: 1.25rem; }
	.table-wrap, .empty { border: 1px solid var(--color-border-default); border-radius: 14px; background: var(--color-bg-elevated); }
	.empty { margin: 0; padding: 18px; color: var(--color-text-secondary); }
	.table-wrap { overflow: auto; }
	table { width: 100%; border-collapse: collapse; text-align: left; font-size: .89rem; }
	th, td { padding: 12px; border-bottom: 1px solid var(--color-border-subtle); vertical-align: middle; }
	th { color: var(--color-text-secondary); font-size: .78rem; }
	tbody tr:last-child td { border: 0; }
	.muted { display: block; color: var(--color-text-secondary); font-size: .8rem; }
	.status { display: inline-block; padding: 3px 8px; border-radius: 99px; background: var(--color-bg-subtle); color: var(--color-text-secondary); font-weight: 700; }
	.status.active { background: var(--color-selected-bg); color: var(--color-primary); }
	.actions { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; }
	button { border: 1px solid var(--color-border-default); border-radius: 6px; background: var(--color-bg-surface); color: var(--color-text-primary); padding: 4px 8px; font: inherit; cursor: pointer; }
</style>
