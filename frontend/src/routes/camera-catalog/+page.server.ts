import { loadCatalog } from '#lib/server/camera-catalog.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => loadCatalog(url.searchParams);
