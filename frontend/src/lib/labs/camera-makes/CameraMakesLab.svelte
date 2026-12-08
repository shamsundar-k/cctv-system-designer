<script lang="ts">
	const sampleMakes = [
		{ id: 1, name: 'AXIS' },
		{ id: 2, name: 'DAHUA' },
		{ id: 3, name: 'HIKVISION' }
	];

	let makes = $state([...sampleMakes]);
	let nextId = 4;
	let editingId = $state<number | null>(null);
	let name = $state('');
	let error = $state('');
	let message = $state('');
	let input: HTMLInputElement;

	function resetForm() {
		editingId = null;
		name = '';
		error = '';
		message = '';
	}

	function editMake(make: (typeof sampleMakes)[number]) {
		resetForm();
		editingId = make.id;
		name = make.name;
		input.focus();
	}

	function save(event: SubmitEvent) {
		event.preventDefault();
		error = '';
		message = '';
		const normalized = name.trim().toUpperCase();

		if (!normalized || [...normalized].length > 150) {
			error = 'Enter a make name up to 150 characters after uppercasing.';
			return;
		}
		if (makes.some((make) => make.id !== editingId && make.name === normalized)) {
			error = 'A make with that name already exists.';
			return;
		}

		const wasEditing = editingId !== null;
		if (wasEditing) {
			makes = makes.map((make) => make.id === editingId ? { ...make, name: normalized } : make);
		} else {
			makes = [...makes, { id: nextId++, name: normalized }];
		}
		resetForm();
		message = wasEditing ? `${normalized} updated in this lab.` : `${normalized} added to this lab.`;
	}
</script>

<div class="max-w-[860px]">
	<nav class="mb-4" aria-label="Lab navigation">
		<a class="font-bold text-ui-text-link" href="/admin/lab">← Development labs</a>
	</nav>
	<h1 class="text-xl font-bold">Add camera makes</h1>
	<p class="mt-1 text-ui-text-secondary">Changes apply to sample data and reset when you reload the page.</p>

	<section class="mt-4 rounded-xl border border-ui-border-default bg-ui-bg-elevated p-4" aria-labelledby="make-form-title">
		<h2 id="make-form-title" class="text-lg font-bold">{editingId === null ? 'Add a make' : 'Edit make'}</h2>
		<form class="mt-3 flex flex-wrap items-end gap-3" onsubmit={save}>
			<label class="grid min-w-0 flex-[1_1_220px] gap-1 text-sm font-semibold">
				Make name
				<input class="min-h-[42px] w-full rounded-md border border-ui-border-default bg-ui-bg-surface px-3 text-ui-text-primary"
					bind:this={input} bind:value={name} required maxlength="150"
					aria-invalid={!!error} aria-describedby={error ? 'make-error' : undefined} />
			</label>
			<button class="min-h-[42px] rounded-md bg-ui-accent px-4 font-bold text-ui-on-accent" type="submit">
				{editingId === null ? 'Add make' : 'Save make'}
			</button>
			{#if editingId !== null}
				<button class="min-h-[42px] rounded-md border border-ui-border-default px-4 font-semibold" type="button"
					onclick={() => { resetForm(); input.focus(); }}>Cancel</button>
			{/if}
		</form>
		{#if error}<p id="make-error" class="mt-2 text-ui-error" role="alert">{error}</p>{/if}
		<p class="mt-2 text-ui-success empty:mt-0" role="status">{message}</p>
	</section>

	<section class="mt-4 rounded-xl border border-ui-border-default bg-ui-bg-elevated p-4" aria-labelledby="make-list-title">
		<h2 id="make-list-title" class="text-lg font-bold">Camera makes</h2>
		<ul class="mt-2 divide-y divide-ui-border-subtle">
			{#each makes.toSorted((a, b) => a.name.localeCompare(b.name)) as make (make.id)}
				<li class="flex items-center justify-between gap-3 py-2">
					<span class="min-w-0 wrap-anywhere">{make.name}</span>
					<button type="button" class="min-h-10 shrink-0 rounded-md px-3 font-semibold text-ui-text-link hover:bg-ui-interactive-hover"
						aria-label={`Edit ${make.name}`} onclick={() => editMake(make)}>Edit</button>
				</li>
			{/each}
		</ul>
	</section>
</div>

<style>
	:where(a, input, button):focus-visible {
		outline: 2px solid var(--color-border-focus);
		outline-offset: 2px;
	}
</style>
