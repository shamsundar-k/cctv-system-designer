import { calculateGroundFootprint } from './camera-fov.ts';

export const limits = {
	horizontalFov: [0.001, 179.999],
	verticalFov: [0.001, 179.999],
	height: [0.1, 100],
	targetDistance: [0],
	direction: [0, 360]
} as const;

type Field = keyof typeof limits;
type Settings = Record<Field, number>;
export type FovInputs = Record<Field, number | undefined>;

export const sampleSettings: Settings = {
	horizontalFov: 100,
	verticalFov: 55,
	height: 4,
	targetDistance: 30,
	direction: 0
};

export function isValidInput(field: Field, value: number | undefined): value is number {
	const [min, max] = limits[field];
	if (field === 'targetDistance') return value !== undefined && Number.isFinite(value) && value > 0;
	return value !== undefined && Number.isFinite(value) && value >= min && (max === undefined || value <= max);
}

export function hasValidInputs(inputs: FovInputs, derivedAngles = false): inputs is Settings {
	return (Object.keys(limits) as Field[]).every((field) => {
		const value = inputs[field];
		if (derivedAngles && (field === 'horizontalFov' || field === 'verticalFov')) {
			return value !== undefined && value > 0 && value < 180;
		}
		return isValidInput(field, value);
	});
}

export function groundGridStep(extent: number) {
	// The grid extends ten cells in each direction from the mount.
	const minimum = extent / 10;
	const power = 10 ** Math.floor(Math.log10(minimum));
	return [1, 2, 5, 10].map((step) => step * power).find((step) => step >= minimum) ?? minimum;
}

const radians = Math.PI / 180;

export function minimumTarget(height: number, verticalFov: number) {
	// At 90 degrees down, the far edge still extends past the mount.
	return height * Math.tan(verticalFov * radians / 2);
}

export function projectFov(settings: Settings) {
	if (!hasValidInputs(settings, true)) return null;
	const { horizontalFov, verticalFov, height, targetDistance, direction } = settings;
	// The upper centre ray hits the requested target. The optical axis is half a VFOV lower.
	const tilt = Math.atan2(height, targetDistance) / radians + verticalFov / 2;
	if (tilt > 90 + 1e-10) return null;
	const optics = {
		heightM: height,
		bearingDeg: direction,
		tiltDownDeg: Math.min(90, tilt),
		hFovDeg: horizontalFov,
		vFovDeg: verticalFov
	};
	const footprint = calculateGroundFootprint(optics);
	if (footprint.status !== 'ok') return null;

	const [tl, tr, br, bl] = footprint.vertices;
	const farWidth = Math.hypot(tr.eastM - tl.eastM, tr.northM - tl.northM);
	const nearWidth = Math.hypot(br.eastM - bl.eastM, br.northM - bl.northM);
	const reach = Math.max(...footprint.vertices.map(({ eastM, northM }) => Math.hypot(eastM, northM)));
	// Signed distances along the bearing. The lower ray can land behind the mount.
	const near = height * Math.tan((90 - optics.tiltDownDeg - verticalFov / 2) * radians);
	const aim = height * Math.tan((90 - optics.tiltDownDeg) * radians);
	const area = (nearWidth + farWidth) * (targetDistance - near) / 2;
	return { optics, footprint, near, aim, far: targetDistance, nearWidth, farWidth, reach, area };
}

export type Coverage = NonNullable<ReturnType<typeof projectFov>>;

export function nearBlindArea(model: Coverage) {
	if (model.near <= 1e-8) return null;
	const [farLeft, farRight, nearRight, nearLeft] = model.footprint.vertices;
	const fraction = model.near / (model.far - model.near);
	// Extend the two horizontal FOV limits back to the line through the mount.
	const atMount = (near: typeof nearLeft, far: typeof farLeft) => ({
		eastM: near.eastM - (far.eastM - near.eastM) * fraction,
		northM: near.northM - (far.northM - near.northM) * fraction
	});
	return [atMount(nearLeft, farLeft), atMount(nearRight, farRight), nearRight, nearLeft];
}

// Rotating the footprint changes its axis-aligned bounds, but not the scene scale.
export function sameFraming(a: Coverage | undefined, b: Coverage) {
	return a === b || (a?.far === b.far && a.optics.heightM === b.optics.heightM
		&& a.optics.hFovDeg === b.optics.hFovDeg && a.optics.vFovDeg === b.optics.vFovDeg);
}

// Keep a single framing reference across the zoom range, even if the widest
// vertical angle would require tilting past straight down at a close target.
export function framingCoverage(settings: Settings) {
	const maxVertical = 2 * Math.atan2(settings.targetDistance, settings.height) / radians;
	return projectFov({ ...settings, verticalFov: Math.min(settings.verticalFov, maxVertical) });
}
