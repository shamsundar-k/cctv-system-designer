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
	return thresholds.length === doriLevels.length && doriLevels.every((_, index) => {
		const value = thresholds[index];
		return typeof value === 'number' && Number.isFinite(value) && value > 0 &&
			(index === 0 || value < (thresholds[index - 1] ?? 0));
	});
}

export function groundPixelDensity(coverage: Coverage, widthPx: number | null, east: number, north: number) {
	if (!coverage.groundVisible || widthPx === null || !Number.isFinite(widthPx) || widthPx <= 0) return null;
	const { near, far, nearWidth, farWidth, optics } = coverage;
	const bearing = optics.bearingDeg * Math.PI / 180;
	const along = east * Math.sin(bearing) + north * Math.cos(bearing);
	const across = east * Math.cos(bearing) - north * Math.sin(bearing);
	const fraction = (along - near) / (far - near);
	if (!Number.isFinite(fraction) || fraction < -1e-9 || fraction > 1 + 1e-9) return null;
	const width = nearWidth + (farWidth - nearWidth) * Math.max(0, Math.min(1, fraction));
	if (Math.abs(across) > width / 2 + 1e-9 * Math.max(1, width)) return null;
	return widthPx / width;
}

export function doriZones(coverage: Pick<Coverage, 'near' | 'far' | 'nearWidth' | 'farWidth'>, widthPx: number, thresholds: number[]): DoriZone[] {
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
