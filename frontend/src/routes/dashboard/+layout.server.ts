import { requireUser } from '#lib/server/authorization.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => ({ user: requireUser(locals.user) });
