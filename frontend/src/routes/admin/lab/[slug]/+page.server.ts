import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

const labs = {
	'new-project': {
		title: 'New project lab',
		description: 'A dedicated workspace for developing the project creation flow.'
	}
} as const;

export const load: PageServerLoad = ({ params }) => {
	const lab = labs[params.slug as keyof typeof labs];
	if (!lab) error(404, 'Development lab not found.');

	return { lab };
};
