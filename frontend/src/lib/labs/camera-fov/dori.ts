import type { Coverage } from './geometry.ts';

// Classic IEC 62676-4:2014 DORI thresholds, in horizontal pixels per metre.
export const doriLevels = [
	{ name: 'Identify', pixelsPerMetre: 250, color: 'error' },
	{ name: 'Recognize', pixelsPerMetre: 125, color: 'warning' },
	{ name: 'Observe', pixelsPerMetre: 62.5, color: 'success' },
	{ name: 'Detect', pixelsPerMetre: 25, color: 'info' }
] as const;

export type DoriZone = {
	level: (typeof doriLevels)[number];
	threshold: number;
	start: number;
	end: number;
	distance: number | null;
};

export type DoriLevelName = DoriZone['level']['name'];

export function hasDoriBand(zone: DoriZone) {
	return zone.end - zone.start >= 1e-8;
}

export function validThresholds(thresholds: (number | undefined)[]): thresholds is number[] {
	return thresholds.length === doriLevels.length && thresholds.every((value, index) =>
		typeof value === 'number' && Number.isFinite(value) && value > 0
		&& (index === 0 || value < (thresholds[index - 1] ?? 0))
	);
}

export function doriZones(coverage: Coverage, widthPx: number, thresholds: number[]): DoriZone[] {
	const { nearWidth, farWidth, near, far } = coverage;
	const widthChange = farWidth - nearWidth;
	let start = 0;
	return doriLevels.map((level, index) => {
		const threshold = thresholds[index];
		const maxWidth = widthPx / threshold;
		// Cross-sections of the level footprint widen linearly along the bearing.
		const end = Math.abs(widthChange) <= 1e-12 * farWidth
			? Number(maxWidth >= nearWidth)
			: Math.max(0, Math.min(1, (maxWidth - nearWidth) / widthChange));
		const zone = { level, threshold, start, end, distance: end > 0 ? near + end * (far - near) : null };
		start = end;
		return zone;
	});
}
