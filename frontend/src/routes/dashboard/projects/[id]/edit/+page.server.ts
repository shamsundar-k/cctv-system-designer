import { error, fail, redirect } from '@sveltejs/kit';
import { readProjectForm } from '#lib/projects/project.ts';
import { requireProjectUser, updateProject } from '#lib/server/projects.ts';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ locals, params, request }) => {
		const user = requireProjectUser(locals.user);
		const { values, errors, center, zoom, thresholds, mapStyle } = readProjectForm(await request.formData());
		if (!center || Object.keys(errors).length) return fail(400, { values, errors });

		let updated: boolean;
		try {
			updated = await updateProject(user.id, params.id, {
				name: values.name, description: values.description, ...center, zoom, thresholds, mapStyle
			});
		} catch (cause) {
			console.error('Unable to update project', cause);
			return fail(503, { values, message: 'The project could not be saved. Please try again.' });
		}
		if (!updated) error(404, 'Project not found.');
		redirect(303, `/dashboard/projects/${params.id}?saved=updated`);
	}
};
