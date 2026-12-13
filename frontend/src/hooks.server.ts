import type { Handle } from '@sveltejs/kit/hooks';
import { error, redirect } from '@sveltejs/kit';
import { clearSessionCookie, getUserForSession, SESSION_COOKIE } from './lib/server/auth';

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.user = null;
	const token = event.cookies.get(SESSION_COOKIE);

	if (token) {
		try {
			event.locals.user = await getUserForSession(token);
			if (!event.locals.user) clearSessionCookie(event.cookies);
		} catch (error) {
			console.error('Unable to load the current session', error);
		}
	}

	if (event.route.id?.startsWith('/admin')) {
		if (!event.locals.user) redirect(303, '/login');
		if (event.locals.user.role !== 'admin') error(403, 'Administrator access required.');
	}

	if (event.route.id && ['/login', '/forgot-password', '/change-password', '/admin/users'].includes(event.route.id)) {
		event.setHeaders({ 'cache-control': 'private, no-store' });
	}

	return resolve(event);
};
