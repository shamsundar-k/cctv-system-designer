import { fail, redirect } from '@sveltejs/kit';
import argon2 from 'argon2';
import { homeForRole } from '#lib/auth/home.ts';
import { passwordErrors } from '#lib/auth/password.ts';
import { allowAuthAttempt } from '#lib/server/auth-rate-limits.ts';
import { clearRecoveryCookie, completeRecovery, getRecovery } from '#lib/server/password-recovery.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies, locals }) => {
	if (locals.user) redirect(303, homeForRole(locals.user.role));
	const recovery = await getRecovery(cookies);
	if (!recovery) clearRecoveryCookie(cookies);
	return { canChangePassword: Boolean(recovery) };
};

export const actions: Actions = {
	default: async ({ request, cookies, locals, getClientAddress }) => {
		if (locals.user) redirect(303, homeForRole(locals.user.role));

		const data = await request.formData();
		const temporaryPassword = String(data.get('temporaryPassword') ?? '');
		const password = String(data.get('password') ?? '');
		const confirmPassword = String(data.get('confirmPassword') ?? '');
		const errors = passwordErrors(password, confirmPassword);
		if (errors.password || errors.confirmPassword) {
			return fail(400, { message: errors.password ?? errors.confirmPassword });
		}
		if (password === temporaryPassword) {
			return fail(400, { message: 'Choose a new password that differs from the temporary password.' });
		}

		try {
			const ip = getClientAddress();
			const rateLimited = () => fail(429, { message: 'Too many attempts. Try again in a few minutes.' });
			if (!await allowAuthAttempt('change-password', `ip:${ip}`, 30)) return rateLimited();

			const recovery = await getRecovery(cookies);
			if (recovery) {
				if (!await allowAuthAttempt('change-password', `ip:${ip}:account:${recovery.userId}`, 10)) {
					return rateLimited();
				}
				if (!temporaryPassword || temporaryPassword.length > 128
					|| !await argon2.verify(recovery.temporaryPasswordHash, temporaryPassword)) {
					return fail(400, { message: 'Enter the temporary password supplied by your administrator.' });
				}

				const newHash = await argon2.hash(password);
				if (await completeRecovery(cookies, recovery, newHash)) {
					clearRecoveryCookie(cookies);
				} else {
					return fail(403, { message: 'This recovery session has ended.' });
				}
			} else {
				return fail(403, { message: 'This recovery session has ended.' });
			}
		} catch (error) {
			console.error('Unable to change the recovered password', error);
			return fail(503, { message: 'Your password could not be changed. Please try again.' });
		}

		redirect(303, '/login?password=changed');
	}
};
