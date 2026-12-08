import { fail, redirect } from '@sveltejs/kit';
import { isCameraModelId } from '../../../../lib/labs/camera-models/fields';
import { requireAdmin } from '../../../../lib/server/authorization';
import { pool } from '../../../../lib/server/db';
import type { Actions, PageServerLoad } from './$types';

type ModelSummary = {
	id: string;
	make_name: string;
	model: string;
	resolution_mp: string;
	resolution_x: number;
	resolution_y: number;
	is_active: boolean;
};

export const load: PageServerLoad = async ({ locals, url }) => {
	requireAdmin(locals.user);
	const edit = url.searchParams.get('edit');
	if (edit && isCameraModelId(edit)) redirect(303, `/admin/lab/add-camera?edit=${edit}`);
	const models = await pool.query<ModelSummary>(`
		SELECT cm.id::text, mk.name AS make_name, cm.model, cm.resolution_mp,
		       cm.resolution_x, cm.resolution_y, cm.is_active
		FROM camera_model cm JOIN camera_makes mk ON mk.id = cm.make_id
		ORDER BY mk.name, cm.model, cm.id`);
	return { models: models.rows };
};

export const actions: Actions = {
	setStatus: async ({ locals, request }) => {
		requireAdmin(locals.user);
		const data = await request.formData();
		const id = String(data.get('id') ?? '');
		const status = data.get('active');
		if (!isCameraModelId(id) || (status !== 'true' && status !== 'false')) {
			return fail(400, { message: 'Invalid status change.' });
		}
		try {
			const result = await pool.query(`UPDATE camera_model SET is_active = $1,
				updated_at = CASE WHEN is_active IS DISTINCT FROM $1 THEN NOW() ELSE updated_at END
				WHERE id = $2`, [status === 'true', id]);
			if (!result.rowCount) return fail(404, { message: 'Camera model not found.' });
			return { message: status === 'true' ? 'Camera model activated.' : 'Camera model deactivated.' };
		} catch (cause) {
			console.error('Unable to set camera model status', cause);
			return fail(500, { message: 'The status could not be updated. Try again.' });
		}
	}
};
