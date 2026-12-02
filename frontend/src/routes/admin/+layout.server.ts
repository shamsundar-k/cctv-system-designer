import { requireAdmin } from '../../lib/server/authorization';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => ({ user: requireAdmin(locals.user) });
