import { redirect } from '@sveltejs/kit';
import { catalogHref } from '#lib/cameras/catalog.ts';
import { requireAdmin } from '#lib/server/authorization.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	requireAdmin(locals.user);
	const edit = url.searchParams.get('edit');
	if (edit !== null) redirect(303, catalogHref('/admin/camera-management/editor', new URLSearchParams({ edit })));
	redirect(303, '/admin/camera-management');
};
