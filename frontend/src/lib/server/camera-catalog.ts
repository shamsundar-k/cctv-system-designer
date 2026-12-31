import { error, fail } from '@sveltejs/kit';
import { catalogFilters, type CameraModelDetails, type CameraModelSummary } from '#lib/cameras/catalog.ts';
import { isCameraModelId, modelFields, type CameraMake } from '#lib/cameras/fields.ts';
import { requireAdmin } from './authorization';
import { pool } from './db';

// JSON field access also supports databases awaiting migration 013.
export async function loadCatalog(params: URLSearchParams, manage = false) {
	const { q, make, status } = catalogFilters(params, manage);
	const [models, makes] = await Promise.all([
		pool.query<CameraModelSummary>(`
			SELECT cm.id::text, cm.make_id::text, mk.name AS make_name, cm.model,
			       cm.resolution_mp, cm.resolution_x, cm.resolution_y, cm.is_active, (to_jsonb(cm)->>'photo_key') IS NOT NULL AS has_photo
			FROM camera_model cm JOIN camera_makes mk ON mk.id = cm.make_id
			WHERE ($1::boolean OR (cm.is_active AND mk.is_active))
			  AND ($2::bigint IS NULL OR cm.make_id = $2)
			  AND ($3::boolean IS NULL OR cm.is_active = $3)
			  AND ($4 = '' OR STRPOS(UPPER(mk.name || ' ' || cm.model), UPPER($4)) > 0)
			ORDER BY mk.name, cm.model, cm.id
		`, [manage, make || null, status ? status === 'active' : null, q]),
		loadMakes(!manage)
	]);
	return { models: models.rows, makes };
}

export async function loadMakes(onlyActive = false) {
	const result = await pool.query<CameraMake>(`
		SELECT id::text, name, is_active FROM camera_makes
		WHERE NOT $1::boolean OR is_active ORDER BY name, id
	`, [onlyActive]);
	return result.rows;
}

export async function loadModel(id: string, manage = false) {
	if (!isCameraModelId(id)) error(404, 'Camera model not found.');
	const { rows } = await pool.query<CameraModelDetails & { estimated_sensor_dimensions_mm?: unknown }>(`
		SELECT cm.id::text, ${modelFields.map((field) => `cm.${field}::text AS ${field}`).join(', ')},
		       ${manage ? 'cm.estimated_sensor_dimensions_mm,' : ''}
		       mk.name AS make_name, cm.is_active, mk.is_active AS make_is_active, (to_jsonb(cm)->>'photo_key') IS NOT NULL AS has_photo
		FROM camera_model cm JOIN camera_makes mk ON mk.id = cm.make_id
		WHERE cm.id = $1 AND ($2::boolean OR (cm.is_active AND mk.is_active))
	`, [id, manage]);
	if (!rows[0]) error(404, 'Camera model not found.');
	return rows[0];
}

export async function listMakes(q: string) {
	const { rows } = await pool.query<CameraMake & { model_count: string }>(`
		SELECT mk.id::text, mk.name, mk.is_active, COUNT(cm.id)::text AS model_count
		FROM camera_makes mk LEFT JOIN camera_model cm ON cm.make_id = mk.id
		WHERE $1 = '' OR STRPOS(UPPER(mk.name), UPPER($1)) > 0
		GROUP BY mk.id ORDER BY mk.name, mk.id
	`, [q]);
	return rows;
}

export async function setModelStatus(locals: App.Locals, request: Request, modelId?: string) {
	requireAdmin(locals.user);
	const data = await request.formData();
	const id = modelId ?? String(data.get('id') ?? '');
	const status = data.get('active');
	if (!isCameraModelId(id) || (status !== 'true' && status !== 'false')) {
		return fail(400, { message: 'Invalid status change.' });
	}

	try {
		const result = await pool.query(`
			UPDATE camera_model SET is_active = $1,
				updated_at = CASE WHEN is_active IS DISTINCT FROM $1 THEN NOW() ELSE updated_at END
			WHERE id = $2
		`, [status === 'true', id]);
		if (!result.rowCount) return fail(404, { message: 'Camera model not found.' });
		return { success: true, message: status === 'true' ? 'Camera model activated.' : 'Camera model deactivated.' };
	} catch (cause) {
		console.error('Unable to set camera model status', cause);
		return fail(500, { message: 'The status could not be updated. Try again.' });
	}
}
