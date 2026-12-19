import { error } from '@sveltejs/kit';
import { isCameraModelId } from '#lib/cameras/fields.ts';
import { requireUser } from '#lib/server/authorization.ts';
import { loadCameraModelPhoto } from '#lib/server/camera-model-photos.ts';
import { pool } from '#lib/server/db.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params, setHeaders }) => {
	setHeaders({ 'cache-control': 'private, no-store' });
	const user = requireUser(locals.user);
	if (!isCameraModelId(params.id)) error(404, 'Photo not found.');
	const { rows } = await pool.query<{ photo_key: string }>(`
		SELECT cm.photo_key
		FROM camera_model cm JOIN camera_makes mk ON mk.id = cm.make_id
		WHERE cm.id = $1 AND cm.photo_key IS NOT NULL
		  AND ($2::boolean OR (cm.is_active AND mk.is_active))
	`, [params.id, user.role === 'admin']);
	if (!rows[0]) error(404, 'Photo not found.');
	const photo = await loadCameraModelPhoto(rows[0].photo_key);
	if (!photo) error(404, 'Photo not found.');
	return new Response(new Uint8Array(photo.bytes), {
		headers: {
			'content-type': photo.contentType,
			'x-content-type-options': 'nosniff'
		}
	});
};
