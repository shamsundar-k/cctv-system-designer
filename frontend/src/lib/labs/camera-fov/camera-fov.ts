import { Plane, Ray, Vector3 } from 'three';

export type CameraFovInput = {
	heightM: number;
	bearingDeg: number;
	tiltDownDeg: number;
	hFovDeg: number;
	vFovDeg: number;
	previewLimitM: number;
};

const corners = [
	{ id: 'topLeft', horizontal: -1, vertical: 1 },
	{ id: 'topRight', horizontal: 1, vertical: 1 },
	{ id: 'bottomRight', horizontal: 1, vertical: -1 },
	{ id: 'bottomLeft', horizontal: -1, vertical: -1 }
] as const;

export type FovCorner = (typeof corners)[number]['id'];
type GroundVertex = { corner: FovCorner; eastM: number; northM: number };

export type CameraFovResult =
	| { status: 'ok'; vertices: [GroundVertex, GroundVertex, GroundVertex, GroundVertex] }
	| { status: 'invalid-input' }
	| { status: 'horizon'; corner: FovCorner }
	| { status: 'beyond-preview-limit'; corner: FovCorner };

const ground = new Plane(new Vector3(0, 0, 1), 0);
const radians = Math.PI / 180;

export function cameraRays({ bearingDeg, tiltDownDeg, hFovDeg, vFovDeg }: CameraFovInput) {
	// World axes are east (+X), north (+Y) and up (+Z).
	const bearing = (bearingDeg % 360) * radians;
	const tilt = tiltDownDeg * radians;
	const east = Math.sin(bearing);
	const north = Math.cos(bearing);
	const sinTilt = Math.sin(tilt);
	const cosTilt = tiltDownDeg === 90 ? 0 : Math.cos(tilt);
	const forward = new Vector3(east * cosTilt, north * cosTilt, -sinTilt);
	const right = new Vector3(north, -east, 0);
	const up = new Vector3(east * sinTilt, north * sinTilt, cosTilt);
	const halfWidth = Math.tan(hFovDeg * radians / 2);
	const halfHeight = Math.tan(vFovDeg * radians / 2);
	return {
		forward,
		right,
		corners: corners.map(({ id, horizontal, vertical }) => ({
			id,
			direction: forward.clone().addScaledVector(right, horizontal * halfWidth)
				.addScaledVector(up, vertical * halfHeight).normalize()
		}))
	};
}

export function calculateGroundFootprint(input: CameraFovInput): CameraFovResult {
	const { heightM, bearingDeg, tiltDownDeg, hFovDeg, vFovDeg, previewLimitM } = input;
	if (![heightM, bearingDeg, tiltDownDeg, hFovDeg, vFovDeg, previewLimitM].every(Number.isFinite)
		|| heightM <= 0 || previewLimitM <= 0 || tiltDownDeg < 0 || tiltDownDeg > 90
		|| hFovDeg <= 0 || hFovDeg >= 180 || vFovDeg <= 0 || vFovDeg >= 180) {
		return { status: 'invalid-input' };
	}

	const ray = new Ray(new Vector3(0, 0, heightM), new Vector3());
	const hit = new Vector3();
	const vertices: GroundVertex[] = [];

	for (const { id, direction } of cameraRays(input).corners) {
		ray.direction.copy(direction);
		// Nearly horizontal rays have an unstable or unusable ground intersection.
		if (ray.direction.z >= -1e-9 || !ray.intersectPlane(ground, hit)) {
			return { status: 'horizon', corner: id };
		}
		const distance = Math.hypot(hit.x, hit.y);
		if (!Number.isFinite(distance) || distance > previewLimitM) {
			return { status: 'beyond-preview-limit', corner: id };
		}
		vertices.push({ corner: id, eastM: hit.x, northM: hit.y });
	}

	return { status: 'ok', vertices: [vertices[0], vertices[1], vertices[2], vertices[3]] };
}
