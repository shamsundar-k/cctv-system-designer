import { fail, redirect } from '@sveltejs/kit';
import { readProjectForm } from '#lib/projects/project.ts';
import { createProject, requireProjectUser } from '#lib/server/projects.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	requireProjectUser(locals.user);
};

export const actions: Actions = {
	default: async ({ locals, request }) => {
		const user = requireProjectUser(locals.user);
		const { values, errors, center, zoom, mapStyle } = readProjectForm(await request.formData());
		if (!center || Object.keys(errors).length) return fail(400, { values, errors });

		let id: string;
		try {
			id = await createProject(user.id, values.name, values.description, center, mapStyle, zoom);
		} catch (cause) {
			console.error('Unable to create project', cause);
			return fail(503, { values, message: 'The project could not be saved. Please try again.' });
		}
		redirect(303, `/dashboard/projects/${id}?saved=created`);
	}
};
