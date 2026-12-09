export type Lens = {
	id: string;
	label: string;
	minFocal: number;
	maxFocal: number;
	minHorizontal: number | null;
	maxHorizontal: number | null;
	minVertical: number | null;
	maxVertical: number | null;
};

export const sampleLens = {
	id: 'sample', label: 'Sample zoom lens', minFocal: 2.8, maxFocal: 12,
	minHorizontal: 32, maxHorizontal: 100, minVertical: 18, maxVertical: 55
} satisfies Lens;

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

function lensCalibration(lens: Lens) {
	const { minFocal, maxFocal, minHorizontal, maxHorizontal, minVertical, maxVertical } = lens;
	if (!Number.isFinite(minFocal) || !Number.isFinite(maxFocal) || minFocal <= 0 || maxFocal < minFocal) return null;
	const fixed = minFocal === maxFocal;
	// Catalog FOV maxima are the wide-end angles at the minimum focal length.
	const horizontal = axisEndpoints(maxHorizontal, minHorizontal, fixed);
	const vertical = axisEndpoints(maxVertical, minVertical, fixed);
	return horizontal && vertical ? { horizontal, vertical } : null;
}

export function hasUsableLens(lens: Lens) {
	return lensCalibration(lens) !== null;
}

function effectiveHalfDimension(focalMm: number, angleDeg: number) {
	return focalMm * Math.tan(angleDeg * radiansPerDegree / 2);
}

function calculateAxisFov(
	{ wideDeg, teleDeg }: { wideDeg: number; teleDeg: number },
	{ minFocal, maxFocal }: Lens,
	focalMm: number,
	fraction: number
) {
	if (focalMm === minFocal || wideDeg === teleDeg) return wideDeg;
	if (focalMm === maxFocal) return teleDeg;

	const wideMm = effectiveHalfDimension(minFocal, wideDeg);
	const teleMm = effectiveHalfDimension(maxFocal, teleDeg);
	const effectiveMm = (1 - fraction) * wideMm + fraction * teleMm;
	return 2 * Math.atan(effectiveMm / focalMm) / radiansPerDegree;
}

export function anglesAtFocalLength(lens: Lens, focalMm: number) {
	const { minFocal, maxFocal } = lens;
	const calibration = lensCalibration(lens);
	if (!calibration || !Number.isFinite(focalMm) || focalMm < minFocal || focalMm > maxFocal) return null;

	const fraction = minFocal === maxFocal ? 0 : (focalMm - minFocal) / (maxFocal - minFocal);
	return {
		horizontalFov: calculateAxisFov(calibration.horizontal, lens, focalMm, fraction),
		verticalFov: calculateAxisFov(calibration.vertical, lens, focalMm, fraction)
	};
}
