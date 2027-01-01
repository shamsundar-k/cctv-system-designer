import { geometryFor, kinds, type Shape } from '#lib/projects/shapes.ts';
import { createHash } from 'node:crypto';
import type { PoolClient } from 'pg';
import { anglesAtFocalLength, hasUsableLens } from '#lib/cameras/optics.ts';
import {
	isDraftId, validateProjectDesign,
	type AssignedProjectDesignIds, type ProjectCamera, type ProjectCameraModel, type ProjectDesign, type ProjectDesignSnapshot, type ProjectDesignSaveResult, type ProjectFolder
} from '#lib/projects/project-design.ts';
import { withTransaction } from './db.ts';
import { isProjectId } from './projects.ts';

type DesignRows = Omit<ProjectDesignSnapshot, 'revision'> & { settings: string; thresholds: ProjectDesign['thresholds'] };
async function lockProject(client: PoolClient, ownerId: string, projectId: string, exclusive = false) {
	const { rowCount } = await client.query(
		`SELECT id FROM projects WHERE id = $1 AND owner_id = $2 FOR ${exclusive ? 'UPDATE' : 'SHARE'}`,
		[projectId, ownerId]
	);
	return rowCount === 1;
}

async function readDesignRows(client: PoolClient, projectId: string): Promise<DesignRows> {
	const { rows: folders } = await client.query<ProjectFolder>(`
		SELECT id::text, name, style, parent_id::text AS "parentId"
		FROM project_folders WHERE project_id = $1 ORDER BY id
	`, [projectId]);
	const { rows: cameras } = await client.query<ProjectCamera>(`
		SELECT pc.id::text, pc.name, pc.style, pc.folder_id::text AS "folderId", 'camera' AS type,
		       ARRAY[ST_X(pc.geometry), ST_Y(pc.geometry)] AS position,
		       pc.camera_model_id::text AS "cameraModelId", pc.focal_length_mm::float8 AS "focalLength",
		       pc.mount_height_m::float8 AS "mountHeight", pc.bearing_deg::float8 AS bearing,
		       'target' AS "aimMode", pc.target_distance_m::float8 AS "targetDistance",
		       pc.target_height_m::float8 AS "targetHeight", NULL AS "tiltDown",
		       ARRAY[p.dori_identify_ppm, p.dori_recognize_ppm, p.dori_observe_ppm, p.dori_detect_ppm]::float8[] AS "doriThresholds"
		FROM project_cameras pc JOIN projects p ON p.id=pc.project_id
		WHERE pc.project_id=$1 ORDER BY pc.id
	`, [projectId]);
	const { rows: [project] } = await client.query('SELECT row_to_json(p)::text AS settings, ARRAY[dori_identify_ppm,dori_recognize_ppm,dori_observe_ppm,dori_detect_ppm]::float8[] AS thresholds FROM projects p WHERE id=$1',[projectId]);
	const shapes: Shape[] = [];
	for (const type of kinds) {
		const {rows} = await client.query(`SELECT id::text, name, style, folder_id::text AS "folderId",
			ST_AsGeoJSON(geometry,17)::json->'coordinates' AS coords ${type==='circle' ? ', radius_m AS radius' : ''}
			FROM project_${type}s WHERE project_id=$1 ORDER BY id`, [projectId]);
		for (const {coords, ...row} of rows) {
			const points = type==='marker' || type==='circle' ? [coords] :
				type==='rectangle' ? [coords[0][0],coords[0][2]] : type==='polygon' ? coords[0].slice(0,-1) : coords;
			shapes.push({...row, type, id: type+':'+row.id, points});
		}
	}
	return { folders, cameras, shapes, settings: project.settings, thresholds:project.thresholds };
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
		thresholds:rows.thresholds, folders: rows.folders, cameras: rows.cameras, shapes: rows.shapes,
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
				INSERT INTO project_folders (project_id, parent_id, name, style) VALUES ($1, $2, $3, $4) RETURNING id::text
			`, [projectId, parent, folder.name.trim(),folder.style ?? null]);
			id = rows[0].id;
		} else {
			await client.query(`UPDATE project_folders SET parent_id = $3, name = $4, style = $5
				WHERE project_id = $1 AND id = $2`,
			[projectId, id, parent, folder.name.trim(),folder.style ?? null]);
		}
		assigned.set(folder.id, id);
		return id;
	}
	for (const folder of folders) await store(folder);
	return assigned;
}

// Only use table and column names selected by server constants. Existing IDs
// have already been checked against the locked project snapshot.
async function storeElement(client: PoolClient, projectId: string, item: Shape | ProjectCamera, folderId: string | null) {
	const type = item.type;
	const id = type === 'camera' ? item.id : item.id.slice(type.length+1);
	const geometry = item.type === 'camera' ? {type:'Point',coordinates:item.position} : geometryFor(item);
	const values: Record<string,unknown> = { folder_id: folderId, name: item.name.trim(),
		style: item.style ?? null, geometry: JSON.stringify(geometry) };
	if (item.type === 'camera') Object.assign(values, {
		camera_model_id:item.cameraModelId, focal_length_mm:item.focalLength, mount_height_m:item.mountHeight,
		bearing_deg:item.bearing, target_distance_m:item.targetDistance, target_height_m:item.targetHeight
	});
	if (item.type === 'circle') values.radius_m=item.radius;
	const columns = Object.keys(values);
	const bindings = columns.map((column,i) => column==='geometry' ? 'ST_SetSRID(ST_GeomFromGeoJSON($'+(i+2)+'::text),4326)' : '$'+(i+2));
	const args: unknown[] = [projectId,...Object.values(values)];
	const table = 'project_'+type+'s';
	const sql = isDraftId(id)
		? `INSERT INTO ${table} (project_id,${columns}) VALUES ($1,${bindings})`
		: `UPDATE ${table} SET (${columns})=(${bindings}) WHERE project_id=$1 AND id=$${args.push(id)}`;
	const { rows } = await client.query(sql+' RETURNING id::text', args);
	return type==='camera' ? rows[0].id : type+':'+rows[0].id;
}

export async function saveProjectDesign(ownerId: string, projectId: string, snapshot: ProjectDesignSnapshot): Promise<ProjectDesignSaveResult> {
	if (!isProjectId(projectId)) return { status: 'not-found' };
	const error = validateProjectDesign(snapshot);
	if (error) return { status: 'invalid', message: error };
	return withTransaction(async client => {
		if (!await lockProject(client, ownerId, projectId, true)) return { status: 'not-found' };
		const previous = await readDesignRows(client, projectId);
		if (snapshot.revision !== revision(previous)) return { status: 'conflict' };
		const shapeIds = new Set(previous.shapes.map(shape => shape.id));
		if (snapshot.shapes.some(shape => !shapeIds.has(shape.id) && !isDraftId(shape.id.slice(shape.type.length+1)))) {
			return {status:'invalid', message:'Element does not belong to this project.'};
		}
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
		const assignedIds: AssignedProjectDesignIds = {
			folders:Object.fromEntries([...folderIds].filter(([id]) => isDraftId(id))), cameras:{}, shapes:{}
		};
		const retained = new Set<string>();
		for (const item of [...snapshot.cameras,...snapshot.shapes]) {
			const folder = item.folderId === null ? null : folderIds.get(item.folderId)!;
			const id = await storeElement(client,projectId,item,folder);
			retained.add(item.id);
			if (id !== item.id) (item.type==='camera' ? assignedIds.cameras : assignedIds.shapes!)[item.id]=id;
		}
		for (const type of ['camera', ...kinds]) {
			const removed = [...previous.cameras,...previous.shapes].filter(item => item.type===type && !retained.has(item.id));
			if (removed.length) await client.query(`DELETE FROM project_${type}s WHERE project_id=$1 AND id=ANY($2::bigint[])`,
				[projectId,removed.map(item => item.id.split(':').at(-1))]);
		}
		await client.query('DELETE FROM project_folders WHERE project_id=$1 AND id=ANY($2::bigint[])',
			[projectId, previous.folders.filter(folder => !folderIds.has(folder.id)).map(folder => folder.id)]);
		const design = await assembleDesign(client, await readDesignRows(client, projectId));
		return { status:'saved', design, assignedIds };
	});
}
