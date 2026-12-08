import { error } from '@sveltejs/kit';
import { sampleDetails } from '#lib/labs/camera-catalog/fixtures.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = ({ params }) => {
	const model = sampleDetails(params.id);
	if (!model) error(404, 'Camera model not found.');
	return { model };
};
