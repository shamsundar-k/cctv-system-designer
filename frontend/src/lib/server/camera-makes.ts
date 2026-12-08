import type { CameraMake } from '#lib/cameras/fields.ts';
import { pool } from './db';

export function readMakeName(form: FormData) {
	return String(form.get('make_name') ?? '').trim().toUpperCase();
}

export function validMakeName(name: string) {
	return name.length > 0 && [...name].length <= 150;
}

export function makeSaveError(cause: unknown) {
	if (cause && typeof cause === 'object' && 'code' in cause) {
		if (cause.code === '23505') return { status: 409, message: 'A make with that name already exists.' } as const;
		if (cause.code === '22001') return { status: 400, message: 'Enter a make name up to 150 characters.' } as const;
	}
	console.error('Unable to save camera make', cause);
	return { status: 500, message: 'The make could not be saved. Try again.' } as const;
}

export async function createMake(name: string) {
	const { rows } = await pool.query<CameraMake>(`
		INSERT INTO camera_makes (name) VALUES (UPPER($1))
		RETURNING id::text, name, is_active
	`, [name]);
	return rows[0];
}

export async function renameMake(id: string, name: string) {
	const result = await pool.query(`
		UPDATE camera_makes SET name = UPPER($1),
			updated_at = CASE WHEN name IS DISTINCT FROM UPPER($1) THEN NOW() ELSE updated_at END
		WHERE id = $2
	`, [name, id]);
	return (result.rowCount ?? 0) > 0;
}

export async function findMakeByName(name: string) {
	const { rows } = await pool.query<CameraMake>(`
		SELECT id::text, name, is_active FROM camera_makes WHERE name = UPPER($1)
	`, [name]);
	return rows[0];
}
