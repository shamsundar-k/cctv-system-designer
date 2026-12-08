import { error, fail } from '@sveltejs/kit';
import {
	isCameraModelId,
	measurementFields,
	measurementLimits,
	modelFields,
	type CameraMake,
	type ModelFields
} from '../../../../lib/labs/camera-models/fields';
import { requireAdmin } from '../../../../lib/server/authorization';
import { pool } from '../../../../lib/server/db';
import type { Actions, PageServerLoad } from './$types';

const ranges = [
	['focal_length_min_mm', 'focal_length_max_mm', 'Focal length'],
	['ir_range_min_m', 'ir_range_max_m', 'Infrared range'],
	['fov_horizontal_min_deg', 'fov_horizontal_max_deg', 'Horizontal field of view'],
	['fov_vertical_min_deg', 'fov_vertical_max_deg', 'Vertical field of view']
] as const;

const modelParameters = [
	'$1::bigint', 'UPPER($2::text)', '$3::text',
	...measurementFields.map(({ kind }, index) => `$${index + 4}::${kind === 'pixels' ? 'integer' : 'numeric'}`)
];

function readFields(form: FormData): ModelFields {
	return Object.fromEntries(modelFields.map((key) => [key, String(form.get(key) ?? '').trim()]));
}

function validate(values: ModelFields) {
	const errors: ModelFields = {};
	if (!isCameraModelId(values.make_id ?? '')) errors.make_id = 'Select a make.';
	if (!values.model || [...values.model].length > 200) errors.model = 'Enter a model name up to 200 characters.';
	if (!values.sensor_size) errors.sensor_size = 'Enter the sensor size.';

	for (const { name, kind } of measurementFields) {
		const value = values[name] ?? '';
		const { min, max, required, step } = measurementLimits[kind];
		if (!value) {
			if (required) errors[name] = 'Enter a value.';
			continue;
		}
		const pattern = step === 1 ? /^\d+$/ : /^(?:\d+(?:\.\d{0,3})?|\.\d{1,3})$/;
		if (!pattern.test(value) || Number(value) < min || Number(value) > max) {
			errors[name] = `Enter ${step === 1 ? 'a whole number' : 'a number with up to 3 decimal places'} from ${min} to ${max}.`;
		}
	}

	for (const [min, max, label] of ranges) {
		if (!errors[min] && !errors[max] && values[min] && values[max] && Number(values[min]) > Number(values[max])) {
			errors[max] = `${label} maximum must be at least the minimum.`;
		}
	}
	return errors;
}

export const load: PageServerLoad = async ({ locals, url }) => {
	requireAdmin(locals.user);
	const edit = url.searchParams.get('edit');
	if (edit !== null && !isCameraModelId(edit)) error(404, 'Camera model not found.');
	const [makes, selected] = await Promise.all([
		pool.query<CameraMake>('SELECT id::text, name, is_active FROM camera_makes ORDER BY name, id'),
		edit ? pool.query<ModelFields>(`
			SELECT ${modelFields.map((key) => `${key}::text`).join(', ')}
			FROM camera_model WHERE id = $1`, [edit]) : null
	]);
	if (edit && !selected?.rows[0]) error(404, 'Camera model not found.');
	return { makes: makes.rows, edit, selected: selected?.rows[0] ?? null };
};

export const actions: Actions = {
	addMake: async ({ locals, request }) => {
		requireAdmin(locals.user);
		const data = await request.formData();
		const values = readFields(data);
		const makeName = String(data.get('make_name') ?? '').trim();
		if (!makeName || [...makeName].length > 150) {
			return fail(400, { values, makeName, makeError: 'Enter a make name up to 150 characters.' });
		}
		try {
			const inserted = await pool.query<CameraMake>(`
				INSERT INTO camera_makes (name) VALUES (UPPER($1)) ON CONFLICT (name) DO NOTHING
				RETURNING id::text, name, is_active`, [makeName]);
			const make = inserted.rows[0] ?? (await pool.query<CameraMake>(`
				SELECT id::text, name, is_active FROM camera_makes WHERE name = UPPER($1)`, [makeName])).rows[0];
			if (!make?.is_active) return fail(409, { values, makeName, makeError: 'This make is unavailable.' });
			return {
				values: { ...values, make_id: make.id },
				makeMessage: inserted.rowCount ? 'Make added and selected.' : 'Existing make selected.'
			};
		} catch (cause) {
			if (cause && typeof cause === 'object' && 'code' in cause && cause.code === '22001') {
				return fail(400, { values, makeName, makeError: 'Use up to 150 characters after uppercasing.' });
			}
			console.error('Unable to add camera make', cause);
			return fail(500, { values, makeName, makeError: 'The make could not be saved. Try again.' });
		}
	},
	save: async ({ locals, request, url }) => {
		requireAdmin(locals.user);
		const edit = url.searchParams.get('edit');
		if (edit !== null && !isCameraModelId(edit)) error(404, 'Camera model not found.');
		const values = readFields(await request.formData());
		const errors = validate(values);
		if (Object.keys(errors).length) return fail(400, { values, errors });

		const parameters = modelFields.map((key) => values[key] || null);
		try {
			const result = edit
				? await pool.query(`
					UPDATE camera_model cm
					SET (${modelFields.join(', ')}) = (${modelParameters.join(', ')}), updated_at = NOW()
					FROM camera_makes mk
					WHERE cm.id = $${parameters.length + 1} AND mk.id = $1
					  AND (mk.is_active OR cm.make_id = mk.id)`, [...parameters, edit])
				: await pool.query(`
					INSERT INTO camera_model (${modelFields.join(', ')})
					SELECT mk.id, ${modelParameters.slice(1).join(', ')}
					FROM camera_makes mk WHERE mk.id = $1 AND mk.is_active`, parameters);
			if (!result.rowCount) {
				return fail(409, { values, message: 'The selected make or camera model is no longer available.' });
			}
			return { saved: true, message: edit ? 'Camera model updated.' : 'Camera model created.' };
		} catch (cause) {
			if (cause && typeof cause === 'object' && 'code' in cause) {
				if (cause.code === '23505') return fail(409, { values, errors: { model: 'This make already has a model with that name.' } });
				if (cause.code === '23503') return fail(409, { values, errors: { make_id: 'This make is no longer available.' } });
				if (cause.code === '22001') return fail(400, { values, errors: { model: 'Use up to 200 characters after uppercasing.' } });
			}
			console.error('Unable to save camera model', cause);
			return fail(500, { values, message: 'The camera model could not be saved. Try again.' });
		}
	}
};
