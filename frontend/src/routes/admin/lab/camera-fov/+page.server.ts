import { hasUsableLens } from '#lib/cameras/optics.ts';
import type { FovCamera } from '#lib/labs/camera-fov/sample-lens.ts';
import { requireAdmin } from '#lib/server/authorization.ts';
import { pool } from '#lib/server/db.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals.user);
	try {
		const { rows } = await pool.query<FovCamera>(`
			SELECT cm.id::text, mk.name || ' ' || cm.model AS label,
			       cm.resolution_x AS "resolutionWidth", cm.resolution_y AS "resolutionHeight",
			       cm.focal_length_min_mm::float8 AS "minFocal", cm.focal_length_max_mm::float8 AS "maxFocal",
			       cm.fov_horizontal_min_deg::float8 AS "minHorizontal", cm.fov_horizontal_max_deg::float8 AS "maxHorizontal",
			       cm.fov_vertical_min_deg::float8 AS "minVertical", cm.fov_vertical_max_deg::float8 AS "maxVertical"
			FROM camera_model cm JOIN camera_makes mk ON mk.id = cm.make_id
			WHERE cm.is_active AND mk.is_active
			ORDER BY mk.name, cm.model, cm.id
		`);
		return { lenses: rows.filter(hasUsableLens), catalogUnavailable: false };
	} catch (cause) {
		console.error('Unable to load camera lens specifications for the FOV lab', cause);
		return { lenses: [], catalogUnavailable: true };
	}
};
