import { error, fail, redirect } from '@sveltejs/kit';
import { deleteProject, requireProjectUser } from '#lib/server/projects.ts';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ locals, params }) => {
		const user = requireProjectUser(locals.user);
		let deleted: boolean;
		try {
			deleted = await deleteProject(user.id, params.id);
		} catch {
			return fail(503, { message: 'The project could not be deleted. Please try again.' });
		}
		if (!deleted) error(404, 'Project not found.');
		redirect(303, '/dashboard');
	}
};
