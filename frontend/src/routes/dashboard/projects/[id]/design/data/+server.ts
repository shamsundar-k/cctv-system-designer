import { json } from '@sveltejs/kit';
import type { ProjectDesignLoadResult, ProjectDesignRequestError, ProjectDesignSaveResult, ProjectDesignSnapshot } from '#lib/projects/project-design.ts';
import { loadProjectDesign, saveProjectDesign } from '#lib/server/project-design.ts';
import type { RequestHandler } from './$types';

function failure(status: number, message: string) {
	return json({ status: 'error', message } satisfies ProjectDesignRequestError, { status });
}

export const GET: RequestHandler = async ({ locals, params, setHeaders }) => {
	setHeaders({ 'cache-control': 'private, no-store' });
	if (!locals.user) return failure(401, 'Your session has expired. Sign in again and retry.');
	if (locals.user.role === 'admin') return failure(403, 'Project access is unavailable to this account.');
	try {
		const design = await loadProjectDesign(locals.user.id, params.id);
		if (!design) return failure(404, 'Project not found.');
		return json({ status: 'loaded', design } satisfies ProjectDesignLoadResult);
	} catch (cause) {
		console.error('Unable to load project design', cause);
		return failure(503, 'The saved design could not be loaded. Please try again.');
	}
};

export const POST: RequestHandler = async ({ locals, params, request, url, setHeaders }) => {
	setHeaders({ 'cache-control': 'private, no-store' });
	if (!locals.user) return failure(401, 'Your session has expired. Sign in again and retry.');
	if (locals.user.role === 'admin') return failure(403, 'Project access is unavailable to this account.');
	const origin = request.headers.get('origin');
	if (origin !== null && origin !== url.origin) return failure(403, 'Invalid request origin.');
	if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
		return failure(415, 'Project design must be sent as JSON.');
	}
	let snapshot: ProjectDesignSnapshot;
	try {
		snapshot = await request.json();
	} catch {
		return failure(400, 'Invalid project design.');
	}
	try {
		const result: ProjectDesignSaveResult = await saveProjectDesign(locals.user.id, params.id, snapshot);
		const status = result.status === 'saved' ? 200 : result.status === 'conflict' ? 409 : result.status === 'not-found' ? 404 : 400;
		return json(result, { status });
	} catch (cause) {
		if (cause && typeof cause === 'object' && 'code' in cause && cause.code === '23514') {
			return failure(400, 'Check geometry and camera settings. Polygons must enclose an area without crossing themselves.');
		}
		console.error('Unable to save project design', cause);
		return failure(503, 'The project could not be saved. Your edits are still open. Please try again.');
	}
};
