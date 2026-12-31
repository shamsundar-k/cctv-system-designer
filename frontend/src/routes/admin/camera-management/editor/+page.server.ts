import { error, fail, redirect } from '@sveltejs/kit';
import {
	isCameraModelId,
	isMeasurementValueValid,
	measurementFields,
	measurementLimits,
	modelFields,
	type ModelFields
} from '#lib/cameras/fields.ts';
import { hasValidSensorDimensions } from '#lib/cameras/optics.ts';
import { estimateModelSensor } from '#lib/cameras/sensor-estimate.ts';
import { requireAdmin } from '#lib/server/authorization.ts';
import { withTransaction } from '#lib/server/db.ts';
import { catalogHref, catalogQuery } from '#lib/cameras/catalog.ts';
import { loadMakes, loadModel } from '#lib/server/camera-catalog.ts';
import { createMake, findMakeByName, makeSaveError, readMakeName, validMakeName } from '#lib/server/camera-makes.ts';
import {
	cleanUncommittedCameraModelPhoto,
	deleteCameraModelPhoto,
	readCameraModelForm,
	storeCameraModelPhoto,
	validateCameraModelPhoto
} from '#lib/server/camera-model-photos.ts';
import type { Actions, PageServerLoad } from './$types';

const ranges = [
	['focal_length_min_mm', 'focal_length_max_mm', 'Focal length'],
	['ir_range_min_m', 'ir_range_max_m', 'Infrared range'],
	['fov_horizontal_min_deg', 'fov_horizontal_max_deg', 'Horizontal field of view'],
	['fov_vertical_min_deg', 'fov_vertical_max_deg', 'Vertical field of view']
] as const;

const savedFields = [...modelFields, 'estimated_sensor_dimensions_mm'];
const modelParameters = [
	'$1::bigint', 'UPPER($2::text)', '$3::text',
	...measurementFields.map(({ kind }, index) => `$${index + 4}::${kind === 'pixels' ? 'integer' : 'numeric'}`),
	`$${modelFields.length + 1}::float8[]`
];

function readFields(form: FormData): ModelFields {
	return Object.fromEntries(modelFields.map((key) => [key, String(form.get(key) ?? '').trim()]));
}

function validate(values: ModelFields) {
	const errors: ModelFields = {};
	if (!isCameraModelId(values.make_id ?? '')) errors.make_id = 'Select a make.';
	if (!values.model || [...values.model].length > 200) errors.model = 'Enter a model name up to 200 characters.';
	if (!values.sensor_size) errors.sensor_size = 'Enter the sensor optical format.';

	for (const { name, kind } of measurementFields) {
		const value = values[name] ?? '';
		const { min, max, required, step } = measurementLimits[kind];
		if (!value) {
			if (required) errors[name] = 'Enter a value.';
			continue;
		}
		if (!isMeasurementValueValid(value, kind)) {
			errors[name] = `Enter ${step === 1 ? 'a whole number' : 'a number with up to 3 decimal places'} from ${min} to ${max}.`;
		}
	}

	for (const [min, max, label] of ranges) {
		if (!errors[min] && !errors[max] && values[min] && values[max] && Number(values[min]) > Number(values[max])) {
			errors[max] = `${label} maximum must be at least the minimum.`;
		}
	}

	const fixed = Number(values.focal_length_min_mm) === Number(values.focal_length_max_mm);
	for (const [min, max] of [ranges[2], ranges[3]]) {
		for (const field of [min, max]) {
			const angle = Number(values[field]);
			if (!errors[field] && (angle <= 0 || angle >= 180)) {
				errors[field] = 'Use an angle above 0° and below 180°.';
			}
		}
		if (fixed && !errors[min] && !errors[max] && Number(values[min]) !== Number(values[max])) {
			errors[max] = 'Use the same minimum and maximum angle for a fixed lens.';
		}
	}
	return errors;
}

export const load: PageServerLoad = async ({ locals, url }) => {
	requireAdmin(locals.user);
	const edit = url.searchParams.get('edit');
	const [makes, selected] = await Promise.all([loadMakes(), edit === null ? null : loadModel(edit, true)]);
	const dimensions = selected?.estimated_sensor_dimensions_mm;
	const fixed = selected?.focal_length_min_mm === selected?.focal_length_max_mm;
	const estimate = hasValidSensorDimensions(dimensions, fixed ? 2 : 4) ? dimensions : null;
	return { makes, edit, selected, estimate };
};

export const actions: Actions = {
	addMake: async ({ locals, request }) => {
		requireAdmin(locals.user);
		const data = await readCameraModelForm(request);
		if (!data) return fail(413, { makeName: '', makeError: 'The form is too large. Try again.' });
		const values = readFields(data);
		const makeName = readMakeName(data);
		if (!validMakeName(makeName)) {
			return fail(400, { values, makeName, makeError: 'Enter a make name up to 150 characters.' });
		}

		let make;
		let created = true;
		try {
			make = await createMake(makeName);
		} catch (cause) {
			const failure = makeSaveError(cause);
			if (failure.status !== 409) return fail(failure.status, { values, makeName, makeError: failure.message });
			created = false;
			try {
				make = await findMakeByName(makeName);
			} catch (lookupFailure) {
				const failure = makeSaveError(lookupFailure);
				return fail(failure.status, { values, makeName, makeError: failure.message });
			}
		}
		if (!make?.is_active) return fail(409, { values, makeName, makeError: 'This make is unavailable.' });
		return {
			values: { ...values, make_id: make.id },
			makeMessage: created ? 'Make added and selected.' : 'Existing make selected.'
		};
	},
	save: async ({ locals, request, url }) => {
		requireAdmin(locals.user);
		const edit = url.searchParams.get('edit');
		if (edit !== null && !isCameraModelId(edit)) error(404, 'Camera model not found.');
		const data = await readCameraModelForm(request);
		if (!data) return fail(413, { photoError: 'Choose a photo up to 2 MiB.' });
		const values = readFields(data);
		const errors = validate(values);
		const { error: rejectedPhoto, photo } = await validateCameraModelPhoto(data.get('photo'));
		const removePhoto = edit !== null && data.get('remove_photo') === 'on';
		const photoError = rejectedPhoto ?? (photo && removePhoto ? 'Choose either a replacement or removal.' : undefined);
		if (Object.keys(errors).length || photoError) return fail(400, { values, errors, photoError });

		const parameters = [...modelFields.map((key) => values[key] || null), estimateModelSensor(values)];
		const changePhoto = Boolean(photo || removePhoto);
		const photoParameter = `$${parameters.length + 1}::text`;
		let newPhotoKey: string | null = null;
		let priorPhotoKey: string | null = null;
		try {
			const rowCount = await withTransaction(async (client) => {
				if (edit && changePhoto) {
					const { rows } = await client.query<{ photo_key: string | null }>(
						'SELECT photo_key FROM camera_model WHERE id = $1 FOR UPDATE', [edit]
					);
					priorPhotoKey = rows[0]?.photo_key ?? null;
				} else if (changePhoto) {
					await client.query('SELECT photo_key FROM camera_model LIMIT 0');
				}
				if (photo) newPhotoKey = await storeCameraModelPhoto(photo);
				const saveParameters = changePhoto ? [...parameters, newPhotoKey] : parameters;
				const result = edit
					? await client.query(`
					UPDATE camera_model cm
					SET (${savedFields.join(', ')}) = (${modelParameters.join(', ')}),
					    ${changePhoto ? `photo_key = ${photoParameter},` : ''}
					    updated_at = NOW()
					FROM camera_makes mk
					WHERE cm.id = $${saveParameters.length + 1} AND mk.id = $1
					  AND (mk.is_active OR cm.make_id = mk.id)`, [...saveParameters, edit])
					: await client.query(`
					INSERT INTO camera_model (${savedFields.join(', ')}${changePhoto ? ', photo_key' : ''})
					SELECT mk.id, ${modelParameters.slice(1).join(', ')}${changePhoto ? `, ${photoParameter}` : ''}
					FROM camera_makes mk WHERE mk.id = $1 AND mk.is_active`, saveParameters);
				return result.rowCount;
			});
			if (!rowCount) {
				if (newPhotoKey) await deleteCameraModelPhoto(newPhotoKey);
				return fail(409, { values, message: 'The selected make or camera model is no longer available.' });
			}
		} catch (cause) {
			if (newPhotoKey) await cleanUncommittedCameraModelPhoto(newPhotoKey);
			if (cause && typeof cause === 'object' && 'code' in cause) {
				if (changePhoto && cause.code === '42703') return fail(503, { values, photoError: 'Photo uploads require database migration 013. You can clear the photo selection and save the camera without a photo.' });
				if (cause.code === '23505') return fail(409, { values, errors: { model: 'This make already has a model with that name.' } });
				if (cause.code === '23503') return fail(409, { values, errors: { make_id: 'This make is no longer available.' } });
				if (cause.code === '22001') return fail(400, { values, errors: { model: 'Use up to 200 characters after uppercasing.' } });
			}
			console.error('Unable to save camera model', cause);
			return fail(500, { values, message: 'The camera model could not be saved. Try again.' });
		}
		if (priorPhotoKey) await deleteCameraModelPhoto(priorPhotoKey);
		const query = catalogQuery(url.searchParams, true);
		query.set('saved', edit ? 'updated' : 'created');
		redirect(303, catalogHref('/admin/camera-management', query));
	}
};
