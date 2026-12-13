import { fail, redirect } from '@sveltejs/kit';
import { homeForRole } from '#lib/auth/home.ts';
import { findAccount } from '#lib/server/account-access.ts';
import { allowAuthAttempt } from '#lib/server/auth-rate-limits.ts';
import { requestPasswordReset } from '#lib/server/password-recovery.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (locals.user) redirect(303, homeForRole(locals.user.role));
};

export const actions: Actions = {
	default: async ({ request, locals, getClientAddress }) => {
		if (locals.user) redirect(303, homeForRole(locals.user.role));

		const data = await request.formData();
		const identifier = String(data.get('identifier') ?? '').trim();
		if (!identifier || identifier.length > 255 || identifier.includes('\0')) {
			return fail(400, { message: 'Enter your username or email address.' });
		}

		const confirmation = { submitted: true };
		try {
			if (!await allowAuthAttempt('forgot-password', `ip:${getClientAddress()}`, 30)) return confirmation;

			const account = await findAccount(identifier);
			const subject = account ? `account:${account.id}` : `identifier:${identifier.toLowerCase()}`;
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
