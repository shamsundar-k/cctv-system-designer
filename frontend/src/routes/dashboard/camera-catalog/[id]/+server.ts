import { redirect } from '@sveltejs/kit';
import { catalogHref, catalogQuery } from '#lib/cameras/catalog.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ url, params }) => {
	redirect(308, catalogHref('/camera-catalog' + '/' + encodeURIComponent(params.id), catalogQuery(url.searchParams)));
};
