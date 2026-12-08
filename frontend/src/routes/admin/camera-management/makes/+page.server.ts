import { error, fail, redirect } from '@sveltejs/kit';
import { catalogHref } from '#lib/cameras/catalog.ts';
import { isCameraModelId, type CameraMake } from '#lib/cameras/fields.ts';
import { requireAdmin } from '#lib/server/authorization.ts';
import { listMakes } from '#lib/server/camera-catalog.ts';
import { createMake, makeSaveError, readMakeName, renameMake, validMakeName } from '#lib/server/camera-makes.ts';
import { pool } from '#lib/server/db.ts';
import type { Actions, PageServerLoad } from './$types';

function makeSearch(params: URLSearchParams) {
	return (params.get('q') ?? '').trim().slice(0, 150);
}

function dialogId(params: URLSearchParams) {
	const id = params.get('dialog');
	if (id === null || id === 'new' || isCameraModelId(id)) return id;
	error(404, 'Camera make not found.');
}

export const load: PageServerLoad = async ({ locals, url }) => {
	requireAdmin(locals.user);
	const q = makeSearch(url.searchParams);
	const dialog = dialogId(url.searchParams);
	const [makes, selected] = await Promise.all([
		listMakes(q),
		dialog && dialog !== 'new'
			? pool.query<CameraMake>('SELECT id::text, name, is_active FROM camera_makes WHERE id = $1', [dialog])
			: null
	]);
	if (selected && !selected.rows[0]) error(404, 'Camera make not found.');
	return { makes, q, dialog, selected: selected?.rows[0] };
};

export const actions: Actions = {
	save: async ({ locals, request, url }) => {
		requireAdmin(locals.user);
		const dialog = dialogId(url.searchParams);
		if (!dialog) return fail(400, { name: '', message: 'Select a make to edit or add a new make.' });
		const name = readMakeName(await request.formData());
		if (!validMakeName(name)) return fail(400, { name, message: 'Enter a make name up to 150 characters.' });

		try {
			if (dialog === 'new') {
				await createMake(name);
			} else if (!await renameMake(dialog, name)) {
				return fail(404, { name, message: 'Camera make not found.' });
			}
		} catch (cause) {
			const failure = makeSaveError(cause);
			return fail(failure.status, { name, message: failure.message });
		}

		const query = new URLSearchParams();
		const q = makeSearch(url.searchParams);
		if (q) query.set('q', q);
		query.set('saved', dialog === 'new' ? 'created' : 'updated');
		redirect(303, catalogHref('/admin/camera-management/makes', query));
	}
};
