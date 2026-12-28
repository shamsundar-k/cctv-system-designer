import { fail, redirect } from '@sveltejs/kit';
import argon2 from 'argon2';
import { homeForRole } from '#lib/auth/home.ts';
import { findAccount, lockAccount } from '#lib/server/account-access.ts';
import { clearSessionCookie, createSession, setSessionCookie } from '#lib/server/auth.ts';
import { allowAuthAttempt } from '#lib/server/auth-rate-limits.ts';
import { withTransaction } from '#lib/server/db.ts';
import { isResetIssued, setRecoveryCookie, startRecovery } from '#lib/server/password-recovery.ts';
import type { Actions, PageServerLoad } from './$types';

// A dummy verification gives unknown and unavailable accounts the same password work.
const DUMMY_HASH = '$argon2id$v=19$m=65536,p=4,t=3$sx9OfkbP7UblTeX49Fi4wg$t7973Wnxfp5MTLV0P+u7QmNICPFiiedYg4Gl70ZUJeE';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const load: PageServerLoad = ({ locals, url }) => {
	if (locals.user) redirect(303, homeForRole(locals.user.role));
	return { passwordChanged: url.searchParams.get('password') === 'changed' };
};

export const actions: Actions = {
	default: async ({ request, cookies, url, getClientAddress }) => {
		const data = await request.formData();
		const email = String(data.get('email') ?? '').trim().toLowerCase();
		const password = String(data.get('password') ?? '');
		const remember = data.get('remember') === 'on';
		const values = { email, remember };
		const unsuccessful = () => fail(400, {
			...values,
			message: 'The email or password is incorrect.'
		});
		const tooManyAttempts = () => fail(429, {
			...values,
			message: 'Too many sign-in attempts. Try again in a few minutes.'
		});

		if (!email || !password) {
			return fail(400, { ...values, message: 'Enter your email address and password.' });
		}
		if (email.length > 255 || password.length > 1024 || email.includes('\0') || !EMAIL_PATTERN.test(email)) {
			return unsuccessful();
		}

		let destination: string;
		try {
			const ip = getClientAddress();
			if (!await allowAuthAttempt('login', `ip:${ip}`, 30)) return tooManyAttempts();

			const account = await findAccount(email);
			const subject = account ? `account:${account.id}` : `email:${email}`;
			if (!await allowAuthAttempt('login', `ip:${ip}:${subject}`, 10)) return tooManyAttempts();

			const hash = account?.resetIssued ? account.temporaryPasswordHash : account?.passwordHash;
			const matches = await argon2.verify(hash ?? DUMMY_HASH, password);
			if (!account || !hash || !matches) return unsuccessful();

			const result = await withTransaction(async (client) => {
				const current = await lockAccount(client, account.id);
				if (!current) return null;

				const resetIssued = await isResetIssued(client, current.id);
				if (resetIssued !== account.resetIssued) return null;
				if (resetIssued) {
					if (!current.isActive || current.approvalStatus !== 'approved' || current.role !== 'user') {
						return null;
					}
					const session = await startRecovery(client, current.id, hash);
					return session ? { kind: 'recovery' as const, session } : null;
				}

				if (current.passwordHash !== hash) return null;
				if (current.approvalStatus === 'pending') return { kind: 'pending' as const };
				if (current.approvalStatus === 'rejected') {
					return { kind: 'rejected' as const, reason: current.rejectionReason };
				}
				if (!current.isActive) return null;

				const session = await createSession(client, current.id, remember);
				return { kind: 'session' as const, session, role: current.role };
			});

			if (!result) return unsuccessful();
			if (result.kind === 'pending') {
				return fail(403, { ...values, message: 'Your account is awaiting administrator approval.' });
			}
			if (result.kind === 'rejected') {
				return fail(403, { ...values, message: 'An administrator rejected your registration.', reason: result.reason });
			}

			const secure = url.protocol === 'https:';
			if (result.kind === 'recovery') {
				clearSessionCookie(cookies);
				setRecoveryCookie(cookies, result.session, secure);
				destination = '/change-password';
			} else {
				setSessionCookie(cookies, result.session.token, {
					remember,
					maxAgeSeconds: result.session.maxAgeSeconds,
					secure
				});
				destination = homeForRole(result.role);
			}
		} catch (error) {
			console.error('Unable to sign in', error);
			return fail(503, { ...values, message: 'Login is temporarily unavailable. Please try again.' });
		}

		redirect(303, destination);
	}
};
