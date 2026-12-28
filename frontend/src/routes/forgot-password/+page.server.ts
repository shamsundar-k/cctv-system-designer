import { fail, redirect } from '@sveltejs/kit';
import { homeForRole } from '#lib/auth/home.ts';
import { findAccount } from '#lib/server/account-access.ts';
import { allowAuthAttempt } from '#lib/server/auth-rate-limits.ts';
import { requestPasswordReset } from '#lib/server/password-recovery.ts';
import type { Actions, PageServerLoad } from './$types';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const load: PageServerLoad = ({ locals }) => {
	if (locals.user) redirect(303, homeForRole(locals.user.role));
};

export const actions: Actions = {
	default: async ({ request, locals, getClientAddress }) => {
		if (locals.user) redirect(303, homeForRole(locals.user.role));

		const data = await request.formData();
		const email = String(data.get('email') ?? '').trim().toLowerCase();
		if (!email || email.length > 255 || email.includes('\0') || !EMAIL_PATTERN.test(email)) {
			return fail(400, { message: 'Enter a valid email address.' });
		}

		const confirmation = { submitted: true };
		try {
			if (!await allowAuthAttempt('forgot-password', `ip:${getClientAddress()}`, 30)) return confirmation;

			const account = await findAccount(email);
			const subject = account ? `account:${account.id}` : `email:${email}`;
			if (await allowAuthAttempt('forgot-password', subject, 5)) {
				await requestPasswordReset(account?.id ?? null);
			}
		} catch (error) {
			console.error('Unable to request password recovery', error);
			return fail(503, { message: 'Password recovery is temporarily unavailable. Please try again.' });
		}

		return confirmation;
	}
};
