import { error } from '@sveltejs/kit';
import { loadProjectDesign } from '#lib/server/project-design.ts';
import { requireProjectUser } from '#lib/server/projects.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params, setHeaders }) => {
	setHeaders({ 'cache-control': 'private, no-store' });
	const user = requireProjectUser(locals.user);
	const design = await loadProjectDesign(user.id, params.id);
	if (!design) error(404, 'Project not found.');
	return { design };
};
