import { redirect } from '@sveltejs/kit';
import { catalogHref } from '#lib/cameras/catalog.ts';
import { requireAdmin } from '#lib/server/authorization.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	requireAdmin(locals.user);
	const edit = url.searchParams.get('edit');
	const query = new URLSearchParams(edit === null ? [] : [['edit', edit]]);
	redirect(303, catalogHref('/admin/camera-management/editor', query));
};
