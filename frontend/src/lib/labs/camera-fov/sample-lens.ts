import type { Lens } from '#lib/cameras/optics.ts';

export const sampleLens = {
	id: 'sample', label: 'Sample zoom lens', minFocal: 2.8, maxFocal: 12,
	minHorizontal: 32, maxHorizontal: 100, minVertical: 18, maxVertical: 55
} satisfies Lens;
