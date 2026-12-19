import { redirect } from '@sveltejs/kit';
import { listProjects, requireProjectUser } from '#lib/server/projects.ts';
import { clearSessionCookie, deleteSession, SESSION_COOKIE } from '../../lib/server/auth';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, depends }) => {
	const user = requireProjectUser(locals.user);
	depends('dashboard:projects');
	try {
		return { projects: await listProjects(user.id), projectsUnavailable: false };
	} catch {
		return { projects: [], projectsUnavailable: true };
	}
};

export const actions: Actions = {
	logout: async ({ cookies }) => {
		const token = cookies.get(SESSION_COOKIE);
		if (token) await deleteSession(token);
		clearSessionCookie(cookies);
		redirect(303, '/login');
	}
};
