import { estimateSensorDimensions } from './optics.ts';
import { isMeasurementValueValid, type ModelFields } from './fields.ts';

export const sensorOpticsFields = [
	'focal_length_min_mm',
	'focal_length_max_mm',
	'fov_horizontal_min_deg',
	'fov_horizontal_max_deg',
	'fov_vertical_min_deg',
	'fov_vertical_max_deg'
] as const;

export function estimateModelSensor(values: ModelFields) {
	const specifications = sensorOpticsFields.map((key) => values[key] ?? '');
	if (!specifications.every((value, index) =>
		isMeasurementValueValid(value, index < 2 ? 'positiveDecimal' : 'angle')
	)) return null;

	const [minFocal, maxFocal, minHorizontal, maxHorizontal, minVertical, maxVertical] =
		specifications.map(Number);
	return estimateSensorDimensions({
		minFocal, maxFocal, minHorizontal, maxHorizontal, minVertical, maxVertical
	});
}
