export const specificationGroups = [
	{
		label: 'Resolution',
		fields: [
			{ name: 'resolution_mp', label: 'Megapixels (MP)', kind: 'positiveDecimal' },
			{ name: 'resolution_x', label: 'Width (pixels)', kind: 'pixels' },
			{ name: 'resolution_y', label: 'Height (pixels)', kind: 'pixels' }
		]
	},
	{
		label: 'Focal length',
		fields: [
			{ name: 'focal_length_min_mm', label: 'Minimum (mm)', kind: 'positiveDecimal' },
			{ name: 'focal_length_max_mm', label: 'Maximum (mm)', kind: 'positiveDecimal' }
		]
	},
	{
		label: 'Infrared range (optional)',
		fields: [
			{ name: 'ir_range_min_m', label: 'Minimum (m)', kind: 'optionalDistance' },
			{ name: 'ir_range_max_m', label: 'Maximum (m)', kind: 'optionalDistance' }
		]
	},
	{
		label: 'Field of view',
		fields: [
			{ name: 'fov_horizontal_min_deg', label: 'Horizontal minimum (°)', kind: 'angle' },
			{ name: 'fov_horizontal_max_deg', label: 'Horizontal maximum (°)', kind: 'angle' },
			{ name: 'fov_vertical_min_deg', label: 'Vertical minimum (°)', kind: 'angle' },
			{ name: 'fov_vertical_max_deg', label: 'Vertical maximum (°)', kind: 'angle' }
		]
	}
] as const;

export const measurementFields = specificationGroups.flatMap(({ fields }) => [...fields]);

export const measurementLimits = {
	positiveDecimal: { min: 0.001, max: 99999.999, step: 0.001, required: true },
	pixels: { min: 1, max: 2147483647, step: 1, required: true },
	optionalDistance: { min: 0, max: 99999.999, step: 0.001, required: false },
	angle: { min: 0, max: 9999.999, step: 0.001, required: true }
};

export function isMeasurementValueValid(value: string, kind: keyof typeof measurementLimits) {
	const { min, max, step } = measurementLimits[kind];
	const pattern = step === 1 ? /^\d+$/ : /^(?:\d+(?:\.\d{0,3})?|\.\d{1,3})$/;
	return pattern.test(value) && Number(value) >= min && Number(value) <= max;
}

export const modelFields = ['make_id', 'model', 'sensor_size', ...measurementFields.map(({ name }) => name)] as const;
export type ModelFields = Partial<Record<(typeof modelFields)[number], string>>;
export type CameraMake = { id: string; name: string; is_active: boolean };

export function isCameraModelId(value: string) {
	return /^[1-9]\d{0,18}$/.test(value) && BigInt(value) <= 9223372036854775807n;
}
