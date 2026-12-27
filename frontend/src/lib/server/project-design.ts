import { createHash } from 'node:crypto';
import type { PoolClient } from 'pg';
import { anglesAtFocalLength, hasUsableLens } from '#lib/cameras/optics.ts';
import {
	isDraftId, validateProjectDesign,
	type ProjectCamera, type ProjectCameraModel, type ProjectDesign, type ProjectDesignSnapshot, type ProjectDesignSaveResult, type ProjectFolder
} from '#lib/projects/project-design.ts';
import { withTransaction } from './db.ts';
import { isProjectId } from './projects.ts';

type DesignRows = Omit<ProjectDesignSnapshot, 'revision'>;
async function lockProject(client: PoolClient, ownerId: string, projectId: string, exclusive = false) {
	const { rowCount } = await client.query(
		`SELECT id FROM projects WHERE id = $1 AND owner_id = $2 FOR ${exclusive ? 'UPDATE' : 'SHARE'}`,
		[projectId, ownerId]
	);
	return rowCount === 1;
}

async function readDesignRows(client: PoolClient, projectId: string): Promise<DesignRows> {
	const { rows: folders } = await client.query<ProjectFolder>(`
		SELECT id::text, name, parent_id::text AS "parentId"
		FROM project_folders WHERE project_id = $1 ORDER BY id
	`, [projectId]);
	const { rows: cameras } = await client.query<ProjectCamera>(`
		SELECT pe.id::text, pe.name, pe.folder_id::text AS "folderId", 'camera' AS type,
		       ARRAY[ST_X(pe.geometry), ST_Y(pe.geometry)] AS position,
		       pc.camera_model_id::text AS "cameraModelId", pc.focal_length_mm::float8 AS "focalLength",
		       pc.mount_height_m::float8 AS "mountHeight", pc.bearing_deg::float8 AS bearing,
		       pc.aim_mode AS "aimMode", pc.target_distance_m::float8 AS "targetDistance",
		       pc.target_height_m::float8 AS "targetHeight", pc.tilt_down_deg::float8 AS "tiltDown",
		       ARRAY[pc.dori_identify_ppm, pc.dori_recognize_ppm, pc.dori_observe_ppm, pc.dori_detect_ppm]::float8[] AS "doriThresholds"
		FROM project_elements pe JOIN project_cameras pc ON pc.element_id = pe.id
		WHERE pe.project_id = $1 AND pe.element_type = 'camera' ORDER BY pe.id
	`, [projectId]);
	return { folders, cameras };
}

async function readModels(client: PoolClient, modelIds: string[], includeCatalog: boolean) {
	const { rows } = await client.query<ProjectCameraModel>(`
		SELECT cm.id::text, mk.name || ' ' || cm.model AS label,
		       cm.resolution_x AS "resolutionWidth", cm.resolution_y AS "resolutionHeight",
		       cm.focal_length_min_mm::float8 AS "minFocal", cm.focal_length_max_mm::float8 AS "maxFocal",
		       cm.fov_horizontal_min_deg::float8 AS "minHorizontal", cm.fov_horizontal_max_deg::float8 AS "maxHorizontal",
		       cm.fov_vertical_min_deg::float8 AS "minVertical", cm.fov_vertical_max_deg::float8 AS "maxVertical",
		       cm.is_active AND mk.is_active AS active
		FROM camera_model cm JOIN camera_makes mk ON mk.id = cm.make_id
		WHERE ($1::boolean AND cm.is_active AND mk.is_active) OR cm.id = ANY($2::bigint[])
		ORDER BY mk.name, cm.model, cm.id${includeCatalog ? '' : ' FOR SHARE OF cm, mk'}
	`, [includeCatalog, modelIds]);
	return rows;
}

function revision(rows: DesignRows) {
	return createHash('sha256').update(JSON.stringify(rows)).digest('hex');
}

async function assembleDesign(client: PoolClient, rows: DesignRows): Promise<ProjectDesign> {
	const usedModelIds = [...new Set(rows.cameras.map(camera => camera.cameraModelId))];
	const models = await readModels(client, usedModelIds, true);
	return {
		...rows,
		revision: revision(rows),
		models: models.filter(model => usedModelIds.includes(model.id) || hasUsableLens(model))
	};
}

export async function loadProjectDesign(ownerId: string, projectId: string): Promise<ProjectDesign | null> {
	if (!isProjectId(projectId)) return null;
	return withTransaction(async client => {
		if (!await lockProject(client, ownerId, projectId)) return null;
		return assembleDesign(client, await readDesignRows(client, projectId));
	});
}

async function storeFolders(client: PoolClient, projectId: string, folders: ProjectFolder[]) {
	const byId = new Map(folders.map(folder => [folder.id, folder]));
	const assigned = new Map<string, string>();
	async function store(folder: ProjectFolder): Promise<string> {
		const storedId = assigned.get(folder.id);
		if (storedId) return storedId;
		const parent = folder.parentId === null ? null : await store(byId.get(folder.parentId)!);
		let id = folder.id;
		if (isDraftId(id)) {
			const { rows } = await client.query<{ id: string }>(`
				INSERT INTO project_folders (project_id, parent_id, name) VALUES ($1, $2, $3) RETURNING id::text
			`, [projectId, parent, folder.name.trim()]);
			id = rows[0].id;
		} else {
			await client.query(`UPDATE project_folders SET parent_id = $3, name = $4, updated_at = NOW()
				WHERE project_id = $1 AND id = $2 AND (parent_id, name) IS DISTINCT FROM ($3::bigint, $4::text)`,
			[projectId, id, parent, folder.name.trim()]);
		}
		assigned.set(folder.id, id);
		return id;
	}
	for (const folder of folders) await store(folder);
	return assigned;
}

async function storeCamera(client: PoolClient, projectId: string, camera: ProjectCamera, folderId: string | null) {
	let id = camera.id;
	const [longitude, latitude] = camera.position;
	if (isDraftId(id)) {
		const { rows } = await client.query<{ id: string }>(`
			INSERT INTO project_elements (project_id, folder_id, element_type, name, geometry)
			VALUES ($1, $2, 'camera', $3, ST_SetSRID(ST_MakePoint($4, $5), 4326)) RETURNING id::text
		`, [projectId, folderId, camera.name.trim(), longitude, latitude]);
		id = rows[0].id;
	} else {
		await client.query(`UPDATE project_elements
			SET folder_id = $3, name = $4, geometry = ST_SetSRID(ST_MakePoint($5, $6), 4326), updated_at = NOW()
			WHERE project_id = $1 AND id = $2 AND element_type = 'camera'
			  AND (folder_id, name, ST_X(geometry), ST_Y(geometry)) IS DISTINCT FROM ($3::bigint, $4::text, $5::float8, $6::float8)`,
		[projectId, id, folderId, camera.name.trim(), longitude, latitude]);
	}
	await client.query(`INSERT INTO project_cameras (
		element_id, camera_model_id, focal_length_mm, mount_height_m, bearing_deg, aim_mode,
		target_distance_m, target_height_m, tilt_down_deg, dori_identify_ppm, dori_recognize_ppm, dori_observe_ppm, dori_detect_ppm)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
		ON CONFLICT (element_id) DO UPDATE SET camera_model_id = EXCLUDED.camera_model_id,
			focal_length_mm = EXCLUDED.focal_length_mm, mount_height_m = EXCLUDED.mount_height_m,
			bearing_deg = EXCLUDED.bearing_deg, aim_mode = EXCLUDED.aim_mode,
			target_distance_m = EXCLUDED.target_distance_m, target_height_m = EXCLUDED.target_height_m,
			tilt_down_deg = EXCLUDED.tilt_down_deg, dori_identify_ppm = EXCLUDED.dori_identify_ppm,
			dori_recognize_ppm = EXCLUDED.dori_recognize_ppm, dori_observe_ppm = EXCLUDED.dori_observe_ppm,
			dori_detect_ppm = EXCLUDED.dori_detect_ppm, updated_at = NOW()
		WHERE (project_cameras.camera_model_id, project_cameras.focal_length_mm, project_cameras.mount_height_m,
			project_cameras.bearing_deg, project_cameras.aim_mode, project_cameras.target_distance_m,
			project_cameras.target_height_m, project_cameras.tilt_down_deg, project_cameras.dori_identify_ppm,
			project_cameras.dori_recognize_ppm, project_cameras.dori_observe_ppm, project_cameras.dori_detect_ppm)
		IS DISTINCT FROM (EXCLUDED.camera_model_id, EXCLUDED.focal_length_mm, EXCLUDED.mount_height_m,
			EXCLUDED.bearing_deg, EXCLUDED.aim_mode, EXCLUDED.target_distance_m, EXCLUDED.target_height_m,
			EXCLUDED.tilt_down_deg, EXCLUDED.dori_identify_ppm, EXCLUDED.dori_recognize_ppm,
			EXCLUDED.dori_observe_ppm, EXCLUDED.dori_detect_ppm)`,
	[id, camera.cameraModelId, camera.focalLength, camera.mountHeight, camera.bearing, camera.aimMode,
		camera.targetDistance, camera.targetHeight, camera.tiltDown, ...camera.doriThresholds]);
	return id;
}

async function removeFolders(client: PoolClient, projectId: string, previous: ProjectFolder[], retained: Map<string, string>) {
	const previousById = new Map(previous.map(folder => [folder.id, folder]));
	const removed = previous.filter(folder => !retained.has(folder.id));
	for (const folder of removed) {
		let destination = folder.parentId;
		const visited = new Set([folder.id]);
		while (destination !== null && !retained.has(destination)) {
			if (visited.has(destination)) { destination = null; break; }
			visited.add(destination);
			destination = previousById.get(destination)?.parentId ?? null;
		}
		// Preserve other element types when folder tools are introduced before their editors.
		await client.query(`UPDATE project_elements SET folder_id = $3, updated_at = NOW()
			WHERE project_id = $1 AND folder_id = $2`, [projectId, folder.id, destination]);
	}
	await client.query('DELETE FROM project_folders WHERE project_id = $1 AND id = ANY($2::bigint[])',
		[projectId, removed.map(folder => folder.id)]);
}

export async function saveProjectDesign(ownerId: string, projectId: string, snapshot: ProjectDesignSnapshot): Promise<ProjectDesignSaveResult> {
	if (!isProjectId(projectId)) return { status: 'not-found' };
	const error = validateProjectDesign(snapshot);
	if (error) return { status: 'invalid', message: error };
	return withTransaction(async client => {
		if (!await lockProject(client, ownerId, projectId, true)) return { status: 'not-found' };
		const previous = await readDesignRows(client, projectId);
		if (snapshot.revision !== revision(previous)) return { status: 'conflict' };
		const previousFolders = new Set(previous.folders.map(folder => folder.id));
		const previousCameras = new Map(previous.cameras.map(camera => [camera.id, camera]));
		if (snapshot.folders.some(folder => !isDraftId(folder.id) && !previousFolders.has(folder.id)) ||
			snapshot.cameras.some(camera => !isDraftId(camera.id) && !previousCameras.has(camera.id))) {
			return { status: 'invalid', message: 'Folder or camera does not belong to this project.' };
		}
		const models = await readModels(client, [...new Set(snapshot.cameras.map(camera => camera.cameraModelId))], false);
		const modelsById = new Map(models.map(model => [model.id, model]));
		for (const camera of snapshot.cameras) {
			const model = modelsById.get(camera.cameraModelId);
			const unchangedModel = previousCameras.get(camera.id)?.cameraModelId === camera.cameraModelId;
			if (!model || (!unchangedModel && !model.active) || !anglesAtFocalLength(model, camera.focalLength)) {
				return { status: 'invalid', message: `Invalid catalog model or focal length for ${camera.name}.` };
			}
		}
		const folderIds = await storeFolders(client, projectId, snapshot.folders);
		const cameraIds = new Map<string, string>();
		for (const camera of snapshot.cameras) {
			const folderId = camera.folderId === null ? null : folderIds.get(camera.folderId)!;
			cameraIds.set(camera.id, await storeCamera(client, projectId, camera, folderId));
		}
		await client.query(`DELETE FROM project_elements WHERE project_id = $1 AND element_type = 'camera' AND id = ANY($2::bigint[])`,
			[projectId, previous.cameras.filter(camera => !cameraIds.has(camera.id)).map(camera => camera.id)]);
		await removeFolders(client, projectId, previous.folders, folderIds);
		const design = await assembleDesign(client, await readDesignRows(client, projectId));
		return { status: 'saved', design, assignedIds: {
			folders: Object.fromEntries([...folderIds].filter(([id]) => isDraftId(id))),
			cameras: Object.fromEntries([...cameraIds].filter(([id]) => isDraftId(id)))
		} };
	});
}
