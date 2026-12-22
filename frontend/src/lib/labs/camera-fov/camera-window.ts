export type Placement = { left?: number; top?: number; width?: number };
export type WindowMode = 'floating' | 'collapsed' | 'maximized';

export const previewFrameAspect = 16 / 9;
const frameChromeHeight = 47;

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

export function windowBounds(placement: Placement, mode: WindowMode, w: number, h: number) {
	const maximized = mode === 'maximized';
	const inset = maximized ? 0 : 8;
	const available = Math.max(0, w - 2 * inset);
	const minWidth = Math.min(240, available);
	const maxHeight = Math.max(0, h - 2 * inset - frameChromeHeight);
	const maxWidth = Math.min(available, Math.max(minWidth, maxHeight * previewFrameAspect + 2));
	const width = maximized ? w : Math.min(maxWidth, Math.max(minWidth, placement.width ?? w * 0.35));
	const frameHeight = Math.max(0, Math.min((width - 2) / previewFrameAspect, maxHeight));
	const height = maximized ? h : mode === 'collapsed' ? 46 : frameChromeHeight + frameHeight;
	const left = maximized ? 0 : Math.max(inset, Math.min(w - width - inset, placement.left ?? w - width - 12));
	const top = maximized ? 0 : Math.max(inset, Math.min(h - height - inset, placement.top ?? 12));
	return { left, top, width, height };
}

export function fitCameraImage(box: Pick<ReturnType<typeof windowBounds>, 'width' | 'height'>, imageAspect: number) {
	const width = Math.max(0, Math.min(box.width - 2, (box.height - frameChromeHeight) * imageAspect));
	return { width, height: width / imageAspect };
}
