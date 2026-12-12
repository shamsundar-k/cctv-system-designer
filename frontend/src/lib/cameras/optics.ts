// A fixed-lens estimate has one width/height pair.
// Zoom estimates have a second pair for the tele end.
export type SensorDimensionsMm = [number, number] | [number, number, number, number];

export function hasValidSensorDimensions(dimensions: unknown, expectedCount: 2 | 4): dimensions is SensorDimensionsMm {
	return Array.isArray(dimensions) && dimensions.length === expectedCount &&
		dimensions.every((value) => Number.isFinite(value) && value > 0);
}

export type LensOptics = {
	minFocal: number;
	maxFocal: number;
	minHorizontal: number | null;
	maxHorizontal: number | null;
	minVertical: number | null;
	maxVertical: number | null;
};

export type Lens = LensOptics & {
	id: string;
	label: string;
};

const radiansPerDegree = Math.PI / 180;
const fixedAngleToleranceDeg = 1e-8;

function isFovAngle(value: number | null): value is number {
	return value !== null && Number.isFinite(value) && value > 0 && value < 180;
}

function axisEndpoints(wide: number | null, tele: number | null, fixed: boolean) {
	const wideDeg = fixed ? wide ?? tele : wide;
	const teleDeg = fixed ? tele ?? wide : tele;
	if (!isFovAngle(wideDeg) || !isFovAngle(teleDeg)) return null;
	if (fixed ? Math.abs(wideDeg - teleDeg) > fixedAngleToleranceDeg : wideDeg < teleDeg) return null;
	return { wideDeg, teleDeg };
}

function hasValidFocalRange({ minFocal, maxFocal }: LensOptics) {
	return Number.isFinite(minFocal) && Number.isFinite(maxFocal) && minFocal > 0 && maxFocal >= minFocal;
}

function lensCalibration({ minFocal, maxFocal, minHorizontal, maxHorizontal, minVertical, maxVertical }: LensOptics) {
	const fixed = minFocal === maxFocal;
	// Catalog FOV maxima are the wide-end angles at the minimum focal length.
	const horizontal = axisEndpoints(maxHorizontal, minHorizontal, fixed);
	const vertical = axisEndpoints(maxVertical, minVertical, fixed);
	return horizontal && vertical ? { horizontal, vertical } : null;
}

export function hasUsableLens(lens: Lens) {
	return hasValidFocalRange(lens) && lensCalibration(lens) !== null;
}

function effectiveDimension(focalMm: number, angleDeg: number) {
	return 2 * focalMm * Math.tan(angleDeg * radiansPerDegree / 2);
}

export function estimateSensorDimensions(optics: LensOptics): SensorDimensionsMm | null {
	if (!hasValidFocalRange(optics)) return null;
	const calibration = lensCalibration(optics);
	if (!calibration) return null;

	const { minFocal, maxFocal } = optics;
	const { horizontal, vertical } = calibration;
	const wideWidth = effectiveDimension(minFocal, horizontal.wideDeg);
	const wideHeight = effectiveDimension(minFocal, vertical.wideDeg);
	if (minFocal === maxFocal) return [wideWidth, wideHeight];

	return [
		wideWidth, wideHeight,
		effectiveDimension(maxFocal, horizontal.teleDeg),
		effectiveDimension(maxFocal, vertical.teleDeg)
	];
}

function interpolateDimension(wideMm: number, teleMm: number, fraction: number) {
	return wideMm + (teleMm - wideMm) * fraction;
}

export function interpolateSensorDimensions(
	[wideWidth, wideHeight, teleWidth = wideWidth, teleHeight = wideHeight]: SensorDimensionsMm,
	fraction: number
): [number, number] {
	return [
		interpolateDimension(wideWidth, teleWidth, fraction),
		interpolateDimension(wideHeight, teleHeight, fraction)
	];
}

function angleFromDimension(dimensionMm: number, focalMm: number) {
	return 2 * Math.atan(dimensionMm / (2 * focalMm)) / radiansPerDegree;
}

function calculateAxisFov(
	{ wideDeg, teleDeg }: { wideDeg: number; teleDeg: number },
	{ minFocal, maxFocal }: Lens,
	focalMm: number,
	fraction: number
) {
	if (focalMm === minFocal || wideDeg === teleDeg) return wideDeg;
	if (focalMm === maxFocal) return teleDeg;

	const wideMm = effectiveDimension(minFocal, wideDeg);
	const teleMm = effectiveDimension(maxFocal, teleDeg);
	return angleFromDimension(interpolateDimension(wideMm, teleMm, fraction), focalMm);
}

export function anglesAtFocalLength(lens: Lens, focalMm: number) {
	const { minFocal, maxFocal } = lens;
	if (!hasValidFocalRange(lens) || !Number.isFinite(focalMm) || focalMm < minFocal || focalMm > maxFocal) return null;

	const fraction = minFocal === maxFocal ? 0 : (focalMm - minFocal) / (maxFocal - minFocal);
	const calibration = lensCalibration(lens);
	if (!calibration) return null;
	return {
		horizontalFov: calculateAxisFov(calibration.horizontal, lens, focalMm, fraction),
		verticalFov: calculateAxisFov(calibration.vertical, lens, focalMm, fraction)
	};
}
