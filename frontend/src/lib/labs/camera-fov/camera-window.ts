export type Placement = { left?: number; top?: number; width?: number };
export type WindowMode = 'floating' | 'collapsed' | 'maximized';

export function readPlacement(value: string | null) {
	const fallback = { placement: {} as Placement, mode: 'floating' as WindowMode, visible: true };
	try {
		const saved = JSON.parse(value ?? 'null');
		if (!saved || typeof saved !== 'object') return fallback;
		const { left, top, width } = saved.placement ?? {};
		if ([left, top, width].every(n => n === undefined || Number.isFinite(n))) {
			fallback.placement = { left, top, width };
		}
		if (saved.mode === 'collapsed' || saved.mode === 'maximized') fallback.mode = saved.mode;
		fallback.visible = saved.visible !== false;
	} catch {
		// Ignore invalid data from an earlier session format.
	}
	return fallback;
}

export function windowBounds(placement: Placement, mode: WindowMode, w: number, h: number, ratio: number) {
	const maximized = mode === 'maximized';
	const inset = maximized ? 0 : 8;
	const available = Math.max(0, w - 2 * inset);
	const minWidth = Math.min(240, available);
	const maxHeight = Math.max(0, h - 2 * inset - 47);
	const maxWidth = Math.min(available, Math.max(minWidth, maxHeight * ratio + 2));
	const width = maximized ? w : Math.min(maxWidth, Math.max(minWidth, placement.width ?? w * 0.35));
	const imageWidth = Math.max(0, Math.min(width - 2, maxHeight * ratio));
	const height = maximized ? h : mode === 'collapsed' ? 46 : 47 + imageWidth / ratio;
	const left = maximized ? 0 : Math.max(inset, Math.min(w - width - inset, placement.left ?? w - width - 12));
	const top = maximized ? 0 : Math.max(inset, Math.min(h - height - inset, placement.top ?? 12));
	return { left, top, width, height, imageWidth };
}
