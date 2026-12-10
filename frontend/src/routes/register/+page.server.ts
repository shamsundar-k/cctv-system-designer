import { fail, redirect } from '@sveltejs/kit';
import argon2 from 'argon2';
import { homeForRole } from '#lib/auth/home.ts';
import { createSession, setSessionCookie } from '../../lib/server/auth';
import { pool } from '../../lib/server/db';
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
	default: async ({ request, cookies, url }) => {
		const data = await request.formData();
		const username = String(data.get('username') ?? '').trim();
		const email = String(data.get('email') ?? '').trim().toLowerCase();
		const password = String(data.get('password') ?? '');
		const confirmPassword = String(data.get('confirmPassword') ?? '');
		const values = { username, email };
		const fieldErrors: Record<string, string> = {};

		if (username.length < 3 || username.length > 100) {
			fieldErrors.username = 'Use between 3 and 100 characters.';
		} else if (!USERNAME_PATTERN.test(username)) {
			fieldErrors.username = 'Use only letters, numbers, underscores, or hyphens.';
		}

		if (!EMAIL_PATTERN.test(email) || email.length > 255) {
			fieldErrors.email = 'Enter a valid email address.';
		}

		if (password.length < 8) {
			fieldErrors.password = 'Use at least 8 characters.';
		} else if (password.length > 128) {
			fieldErrors.password = 'Use no more than 128 characters.';
		}

		if (confirmPassword !== password) {
			fieldErrors.confirmPassword = 'Passwords do not match.';
		}

		if (Object.keys(fieldErrors).length > 0) {
			return invalid(values, fieldErrors, 'Check the highlighted fields and try again.');
		}

		try {
			const existing = await pool.query<{ username_taken: boolean; email_taken: boolean }>(
				`SELECT
					EXISTS (SELECT 1 FROM users WHERE LOWER(username) = LOWER($1)) AS username_taken,
					EXISTS (SELECT 1 FROM users WHERE LOWER(email) = LOWER($2)) AS email_taken`,
				[username, email]
			);

			if (existing.rows[0]?.username_taken) {
				fieldErrors.username = 'That username is already taken.';
			}
			if (existing.rows[0]?.email_taken) {
				fieldErrors.email = 'An account already exists for that email.';
			}

			if (Object.keys(fieldErrors).length > 0) {
				return invalid(values, fieldErrors, 'Choose different account details.');
			}

			const passwordHash = await argon2.hash(password);
			const result = await pool.query<{ id: string }>(
				`INSERT INTO users (username, email, password_hash, role, is_active)
				 VALUES ($1, $2, $3, 'user', TRUE)
				 RETURNING id::text`,
				[username, email, passwordHash]
			);

			const session = await createSession(result.rows[0].id, false);
			setSessionCookie(cookies, session.token, {
				remember: false,
				maxAgeSeconds: session.maxAgeSeconds,
				secure: url.protocol === 'https:'
			});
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

		redirect(303, homeForRole('user'));
	}
};
