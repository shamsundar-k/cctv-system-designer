export type Lens = {
	id: string;
	label: string;
	minFocal: number;
	maxFocal: number;
	minHorizontal: number;
	maxHorizontal: number;
	minVertical: number;
	maxVertical: number;
};

export const sampleLens: Lens = {
	id: 'sample', label: 'Sample zoom lens', minFocal: 2.8, maxFocal: 12,
	minHorizontal: 32, maxHorizontal: 100, minVertical: 18, maxVertical: 55
};

export function hasUsableLens(lens: Lens) {
	const { minFocal, maxFocal, minHorizontal, maxHorizontal, minVertical, maxVertical } = lens;
	return [minFocal, maxFocal, minHorizontal, maxHorizontal, minVertical, maxVertical].every(Number.isFinite)
		&& minFocal > 0 && maxFocal >= minFocal
		&& minHorizontal >= 0.001 && maxHorizontal >= minHorizontal && maxHorizontal <= 179.999
		&& minVertical >= 0.001 && maxVertical >= minVertical && maxVertical <= 179.999;
}

export function anglesAtFocalLength(lens: Lens, focalLength: number) {
	const { minFocal, maxFocal, minHorizontal, maxHorizontal, minVertical, maxVertical } = lens;
	const blend = focalLength <= minFocal || minFocal === maxFocal ? 0
		: focalLength >= maxFocal ? 1 : (focalLength - minFocal) / (maxFocal - minFocal);
	const interpolate = (wide: number, narrow: number) => blend === 1 ? narrow : wide - (wide - narrow) * blend;
	return {
		horizontalFov: interpolate(maxHorizontal, minHorizontal),
		verticalFov: interpolate(maxVertical, minVertical)
	};
}
