import { fail, redirect } from '@sveltejs/kit';
import argon2 from 'argon2';
import { homeForRole } from '#lib/auth/home.ts';
import { passwordErrors } from '#lib/auth/password.ts';
import { withTransaction } from '#lib/server/db.ts';
import type { Actions, PageServerLoad } from './$types';

const USERNAME_PATTERN = /^[a-zA-Z0-9_-]+$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type RegistrationValues = {
	username: string;
	email: string;
};

function invalid(values: RegistrationValues, fieldErrors: Record<string, string>, message: string) {
	return fail(400, { ...values, fieldErrors, message });
}

export const load: PageServerLoad = ({ locals }) => {
	if (locals.user) redirect(303, homeForRole(locals.user.role));
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		if (locals.user) redirect(303, homeForRole(locals.user.role));
		const data = await request.formData();
		const username = String(data.get('username') ?? '').trim();
		const email = String(data.get('email') ?? '').trim().toLowerCase();
		const password = String(data.get('password') ?? '');
		const confirmPassword = String(data.get('confirmPassword') ?? '');
		const values = { username, email };
		const fieldErrors: Record<string, string> = { ...passwordErrors(password, confirmPassword) };

		if (username.length < 3 || username.length > 100) {
			fieldErrors.username = 'Use between 3 and 100 characters.';
		} else if (!USERNAME_PATTERN.test(username)) {
			fieldErrors.username = 'Use only letters, numbers, underscores, or hyphens.';
		}

		if (!EMAIL_PATTERN.test(email) || email.length > 255) {
			fieldErrors.email = 'Enter a valid email address.';
		}

		if (Object.keys(fieldErrors).length > 0) {
			return invalid(values, fieldErrors, 'Check the highlighted fields and try again.');
		}

		try {
			const passwordHash = await argon2.hash(password);
			await withTransaction(async (client) => {
				await client.query(`SELECT pg_advisory_xact_lock(hashtext('register_user'))`);
				const result = await client.query<{ username_taken: boolean; email_taken: boolean }>(
					`SELECT
						EXISTS (SELECT 1 FROM users WHERE LOWER($1) IN (LOWER(username), LOWER(email))) AS username_taken,
						EXISTS (SELECT 1 FROM users WHERE LOWER($2) IN (LOWER(username), LOWER(email))) AS email_taken`,
					[username, email]
				);
				const existing = result.rows[0];
				if (existing.username_taken) fieldErrors.username = 'That username is already taken.';
				if (existing.email_taken) fieldErrors.email = 'An account already exists for that email.';
				if (existing.username_taken || existing.email_taken) return;

				await client.query(
					`INSERT INTO users (username, email, password_hash, role, is_active, approval_status)
					 VALUES ($1, $2, $3, 'user', FALSE, 'pending')`,
					[username, email, passwordHash]
				);
			});

			if (Object.keys(fieldErrors).length > 0) {
				return invalid(values, fieldErrors, 'Choose different account details.');
			}
		} catch (error) {
			const databaseError = error as { code?: string };
			if (databaseError.code === '23505') {
				return invalid(
					values,
					{},
					'That username or email is already registered. Try another one.'
				);
			}

			console.error('Registration failed', error);
			return fail(503, {
				...values,
				fieldErrors: {} as Record<string, string>,
				message: 'Registration is temporarily unavailable. Please try again.'
			});
		}

		redirect(303, '/registration-pending');
	}
};
