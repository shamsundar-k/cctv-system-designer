export type WindowMode = 'docked' | 'collapsed' | 'maximized';

const frameChromeHeight = 47;

export function readWindowState(value: string | null): { mode: WindowMode; visible: boolean } {
	try {
		const saved = JSON.parse(value ?? 'null');
		return {
			mode: saved?.mode === 'collapsed' || saved?.mode === 'maximized' ? saved.mode : 'docked',
			visible: saved?.visible !== false
		};
	} catch {
		return { mode: 'docked', visible: true };
	}
}

export function windowBounds(mode: WindowMode, dockWidth: number, width: number, height: number) {
	if (mode === 'maximized') return { width, height };
	return {
		width: dockWidth,
		height: mode === 'collapsed' ? 46 : Math.min(205, frameChromeHeight + dockWidth / (16 / 9))
	};
}

export function fitCameraImage(box: { width: number; height: number }, imageAspect: number) {
	const width = Math.max(0, Math.min(box.width - 2, (box.height - frameChromeHeight) * imageAspect));
	return { width, height: width / imageAspect };
}
