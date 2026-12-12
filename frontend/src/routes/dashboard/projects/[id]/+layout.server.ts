import { error } from '@sveltejs/kit';
import { findProject, requireProjectUser } from '#lib/server/projects.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, params }) => {
	const user = requireProjectUser(locals.user);
	const project = await findProject(user.id, params.id);
	if (!project) error(404, 'Project not found.');
	return { project };
};
