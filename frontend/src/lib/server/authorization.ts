import { error, redirect } from '@sveltejs/kit';

export function requireUser(user: App.User | null): App.User {
	if (!user) redirect(303, '/login');
	return user;
}

export function requireAdmin(user: App.User | null): App.User {
	const currentUser = requireUser(user);
	if (currentUser.role !== 'admin') error(403, 'Administrator access required.');
	return currentUser;
}
