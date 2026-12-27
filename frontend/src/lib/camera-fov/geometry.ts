export const topRayGroundLimit = 250;

export const limits = {
	horizontalFov: [0.001, 179.999],
	verticalFov: [0.001, 179.999],
	height: [0.1, 100],
	targetDistance: [0, 150],
	targetHeight: [0],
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
	targetHeight: 0,
	direction: 0
};

export function isValidInput(field: Field, value: number | undefined): value is number {
	const [min, max] = limits[field];
	if (field === 'targetDistance') return value !== undefined && Number.isFinite(value) && value > 0 && value <= limits.targetDistance[1];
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

export function minimumTarget(height: number, verticalFov: number, targetHeight = 0) {
	// At 90 degrees down, the far edge still extends past the mount.
	return Math.max(0, height - targetHeight) * Math.tan(verticalFov * radians / 2);
}

export function projectFov(settings: Settings) {
	if (!hasValidInputs(settings, true)) return null;
	const { horizontalFov, verticalFov, height, targetDistance, targetHeight, direction } = settings;
	const topDown = Math.atan2(height - targetHeight, targetDistance);
	const tilt = topDown / radians + verticalFov / 2;
	if (tilt > 90 + 1e-10) return null;
	const optics = {
		heightM: height,
		bearingDeg: direction,
		tiltDownDeg: Math.min(90, tilt),
		hFovDeg: horizontalFov,
		vFovDeg: verticalFov
	};
	const bottomDown = (optics.tiltDownDeg + verticalFov / 2) * radians;
	const lowerHit = bottomDown > 0 ? height / Math.tan(bottomDown) : Infinity;
	const groundVisible = lowerHit < targetDistance;
	// In the 3D planning view, clip the footprint at the user's target distance.
	const near = groundVisible ? lowerHit : targetDistance;
	const bearing = direction * radians;
	const east = Math.sin(bearing);
	const north = Math.cos(bearing);
	const tiltRad = optics.tiltDownDeg * radians;
	const widthAt = (distance: number, z: number) => 2 * Math.tan(horizontalFov * radians / 2)
		* (distance * Math.cos(tiltRad) + (height - z) * Math.sin(tiltRad));
	const offset = (distance: number, across: number) => ({
		eastM: east * distance + north * across, northM: north * distance - east * across
	});
	const farWidth = groundVisible ? widthAt(targetDistance, 0) : 0;
	const nearWidth = groundVisible ? widthAt(near, 0) : 0;
	const footprint = { status: 'ok' as const, vertices: [
		{ corner: 'topLeft' as const, ...offset(targetDistance, -farWidth / 2) },
		{ corner: 'topRight' as const, ...offset(targetDistance, farWidth / 2) },
		{ corner: 'bottomRight' as const, ...offset(near, nearWidth / 2) },
		{ corner: 'bottomLeft' as const, ...offset(near, -nearWidth / 2) }
	] };
	const targetWidth = widthAt(targetDistance, targetHeight);
	const target = { ...offset(targetDistance, 0), heightM: targetHeight, widthM: targetWidth };
	const topGroundDistance = topDown > 0 ? height * targetDistance / (height - targetHeight) : null;
	const topRayHitsGround = topGroundDistance !== null && topGroundDistance <= topRayGroundLimit;
	const topRayEndDistance = targetHeight === 0 ? targetDistance
		: topGroundDistance !== null && topRayHitsGround ? topGroundDistance : targetDistance * 1.15;
	const reach = Math.max(topRayEndDistance, Math.hypot(targetDistance, targetWidth / 2),
		...footprint.vertices.map(({ eastM, northM }) => Math.hypot(eastM, northM)));
	const aim = height * Math.tan((90 - optics.tiltDownDeg) * radians);
	const area = (nearWidth + farWidth) * (targetDistance - near) / 2;
	return { optics, footprint, groundVisible, near, aim, far: targetDistance, nearWidth, farWidth, reach, area, target,
		topGroundDistance, topRayHitsGround, topRayEndDistance };
}

export type Coverage = NonNullable<ReturnType<typeof projectFov>>;

export function nearBlindArea(model: Coverage) {
	if (!model.groundVisible || model.near <= 1e-8) return null;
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
	const maxVertical = 180 - 2 * Math.atan2(settings.height - settings.targetHeight, settings.targetDistance) / radians;
	return projectFov({ ...settings, verticalFov: Math.min(settings.verticalFov, maxVertical) });
}
