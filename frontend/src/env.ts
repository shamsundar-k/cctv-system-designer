import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	PUBLIC_MAP_STYLE_URL: {
		public: true,
		schema: (value) => value?.trim() || undefined,
		description: 'Browser-accessible URL of the default Martin map style JSON.'
	},
	PGHOST: { schema: (value) => value ?? 'localhost' },
	PGPORT: { schema: (value) => value ?? '5432' },
	PGDATABASE: { schema: (value) => value },
	PGUSER: { schema: (value) => value },
	PGPASSWORD: { schema: (value) => value },
	CAMERA_MODEL_PHOTO_DIR: {
		schema: (value) => value?.trim() || '.camera-model-photos',
		description: 'Persistent server directory for uploaded camera model photo files.'
	}
});

