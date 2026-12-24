import { loadFovLenses } from '#lib/server/fov-lenses.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url, setHeaders }) => {
	setHeaders({ 'cache-control': 'private, no-store' });
	const requested = url.searchParams.get('camera');
	const catalog = await loadFovLenses();
	const camera = catalog.lenses.find(lens => lens.id === requested);
	return { ...catalog, cameraId: camera?.id, unavailable: requested !== null && !camera };
};
