import { calculateGroundFootprint } from './camera-fov.ts';

export const limits = {
	horizontalFov: [0.001, 179.999],
	verticalFov: [0.001, 179.999],
	height: [0.1, 100],
	targetDistance: [0],
	direction: [0, 360],
	previewLimit: [0.1, 250]
} as const;

type Field = keyof typeof limits;
type Settings = Record<Field, number>;
export type FovInputs = Record<Field, number | undefined>;

export const sampleSettings: Settings = {
	horizontalFov: 100,
	verticalFov: 55,
	height: 4,
	targetDistance: 5,
	direction: 25,
	previewLimit: 35
};

export function isValidInput(field: Field, value: number | undefined): value is number {
	const [min, max] = limits[field];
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

export function groundGridStep(previewLimit: number) {
	const steps = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50];
	// The grid extends ten cells from the camera in each direction.
	return steps.find((step) => step * 10 >= previewLimit) ?? 50;
}

export type Point = { x: number; y: number };
type Bounds = { left: number; right: number; bottom: number; top: number };

export type Plot = {
	bounds: Bounds;
	region: Point[];
	camera: Point;
	aimEnd: Point;
	groundSegment?: [Point, Point];
};

const radians = Math.PI / 180;

function corners({ left, right, bottom, top }: Bounds): Point[] {
	return [{ x: left, y: bottom }, { x: right, y: bottom }, { x: right, y: top }, { x: left, y: top }];
}

// Clip the side view's vertical cross-section to its display rectangle.
function clip(bounds: Bounds, ...planes: ((point: Point) => number)[]): Point[] {
	let polygon = corners(bounds);
	for (const distance of planes) {
		const clipped: Point[] = [];
		for (const [i, end] of polygon.entries()) {
			const start = polygon[(i + polygon.length - 1) % polygon.length];
			const from = distance(start);
			const to = distance(end);
			if ((from > 0 && to < 0) || (from < 0 && to > 0)) {
				const fraction = from / (from - to);
				clipped.push({ x: start.x + fraction * (end.x - start.x), y: start.y + fraction * (end.y - start.y) });
			}
			if (to >= 0) clipped.push(end);
		}
		polygon = clipped;
	}
	return polygon;
}

function groundHit(height: number, angle: number): number | null {
	if (angle <= 0) return null;
	return angle === 90 ? 0 : height / Math.tan(angle * radians);
}

export function projectFov({ horizontalFov, verticalFov, height, targetDistance, direction, previewLimit }: Settings) {
	if (!isValidInput('targetDistance', targetDistance)) return null;

	// Target distance is the horizontal run from the mount to the optical axis's ground hit.
	const pitch = Math.atan2(height, targetDistance);
	const tilt = pitch / radians;
	const optics = {
		heightM: height,
		bearingDeg: direction,
		tiltDownDeg: tilt,
		hFovDeg: horizontalFov,
		vFovDeg: verticalFov,
		previewLimitM: previewLimit
	};
	const footprint = calculateGroundFootprint(optics);
	if (footprint.status === 'invalid-input') return null;

	const yaw = (direction % 360) * radians;
	const sinYaw = Math.sin(yaw);
	const cosYaw = Math.cos(yaw);
	const sinPitch = Math.sin(pitch);
	const cosPitch = targetDistance === 0 ? 0 : Math.cos(pitch);
	const verticalSlope = Math.tan(verticalFov * radians / 2);
	const near = groundHit(height, tilt + verticalFov / 2);
	const far = groundHit(height, tilt - verticalFov / 2);

	// Forward and height are in metres. Positive tilt points toward the ground (Z = 0).
	const depth = (forward: number, z: number) => forward * cosPitch - (z - height) * sinPitch;
	const up = (forward: number, z: number) => forward * sinPitch + (z - height) * cosPitch;
	const plottedTargetDistance = Math.min(targetDistance, previewLimit);
	// Allow for rays behind the mount at steep tilt without changing the scale as the lens zooms.
	const behind = Math.min(previewLimit, Math.max(previewLimit / 6, height * Math.tan(pitch)));
	const profileBounds = {
		left: -behind,
		right: previewLimit,
		bottom: 0,
		top: Math.max(height * 1.25, previewLimit * 0.5)
	};
	const profileRegion = clip(profileBounds,
		({ x, y }) => verticalSlope * depth(x, y) + up(x, y),
		({ x, y }) => verticalSlope * depth(x, y) - up(x, y)
	);
	const plan: Plot = {
		bounds: { left: -previewLimit, right: previewLimit, bottom: -previewLimit, top: previewLimit },
		region: footprint.status === 'ok' ? footprint.vertices.map(({ eastM, northM }) => ({ x: eastM, y: northM })) : [],
		camera: { x: 0, y: 0 },
		aimEnd: { x: plottedTargetDistance * sinYaw, y: plottedTargetDistance * cosYaw }
	};
	const profile: Plot = {
		bounds: profileBounds,
		region: profileRegion,
		camera: { x: 0, y: height },
		aimEnd: {
			x: plottedTargetDistance,
			y: targetDistance <= previewLimit ? 0 : height * (1 - previewLimit / targetDistance)
		}
	};
	if (footprint.status === 'ok' && near !== null && far !== null) {
		profile.groundSegment = [{ x: near, y: 0 }, { x: far, y: 0 }];
	}
	return { plan, profile, optics, footprint, near, aim: targetDistance, far };
}
