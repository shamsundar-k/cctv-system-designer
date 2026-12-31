import { error, redirect } from '@sveltejs/kit';
import { genericCameraPhoto } from '#lib/cameras/photo.ts';
import { isCameraModelId } from '#lib/cameras/fields.ts';
import { loadCameraModelPhoto } from '#lib/server/camera-model-photos.ts';
import { pool } from '#lib/server/db.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params, setHeaders }) => {
	setHeaders({ 'cache-control': 'private, no-store' });
	if (!isCameraModelId(params.id)) error(404, 'Photo not found.');
	const { rows } = await pool.query<{ photo_key: string | null }>(`
		SELECT to_jsonb(cm)->>'photo_key' AS photo_key
		FROM camera_model cm JOIN camera_makes mk ON mk.id = cm.make_id
		WHERE cm.id = $1
		  AND ($2::boolean OR (cm.is_active AND mk.is_active))
	`, [params.id, locals.user?.role === 'admin']);
	if (!rows[0]) error(404, 'Photo not found.');
	const key = rows[0].photo_key;
	const photo = key ? await loadCameraModelPhoto(key) : null;
	if (!photo) redirect(302, genericCameraPhoto);
	return new Response(new Uint8Array(photo.bytes), {
		headers: {
			'content-type': photo.contentType,
			'x-content-type-options': 'nosniff'
		}
	});
};
