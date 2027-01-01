import { redirect } from '@sveltejs/kit';
import { homeForRole } from '#lib/auth/home.ts';
import type { ProjectMapStyle } from '#lib/projects/project-map-style.ts';
import type { DashboardProject, Project, ProjectCenter, ProjectSummary } from '#lib/projects/project.ts';
import { requireUser } from './authorization';
import { pool } from './db';

export function isProjectId(id: string) {
	return /^[1-9]\d{0,18}$/.test(id) && BigInt(id) <= 9223372036854775807n;
}

export function requireProjectUser(user: App.User | null) {
	const currentUser = requireUser(user);
	if (currentUser.role === 'admin') redirect(303, homeForRole(currentUser.role));
	return currentUser;
}

export async function listProjects(ownerId: string): Promise<DashboardProject[]> {
	const { rows } = await pool.query<ProjectSummary & { createdAt: Date }>(
		`SELECT id::text, name, coalesce(description,'') AS description, created_at AS "createdAt"
		 FROM projects
		 WHERE owner_id = $1
		 ORDER BY created_at DESC, projects.id DESC`,
		[ownerId]
	);
	return rows.map(({ createdAt, ...project }) => ({ ...project, createdAt: createdAt.toISOString() }));
}

export async function createProject(ownerId: string, name: string, description: string, center: ProjectCenter, mapStyle: ProjectMapStyle, zoom: number) {
	const { rows } = await pool.query<{ id: string }>(
		`INSERT INTO projects (owner_id, name, description, center_longitude, center_latitude, map_style, default_zoom)
		 VALUES ($1, $2, $3, $4, $5, $6, $7)
		 RETURNING id::text`,
		[ownerId, name, description, center.longitude, center.latitude, mapStyle, zoom]
	);
	return rows[0].id;
}

export async function findProject(ownerId: string, id: string) {
	if (!isProjectId(id)) return null;

	const { rows } = await pool.query<Project>(
		`SELECT id::text, name, coalesce(description,'') AS description, default_zoom AS zoom,
		        ARRAY[dori_identify_ppm,dori_recognize_ppm,dori_observe_ppm,dori_detect_ppm]::float8[] AS thresholds, center_longitude AS longitude, center_latitude AS latitude,
		        CASE WHEN map_style = 'default' THEN 'basic' ELSE map_style END AS "mapStyle"
		 FROM projects
		 WHERE id = $1 AND owner_id = $2`,
		[id, ownerId]
	);
	return rows[0] ?? null;
}

export async function updateProject(ownerId: string, id: string, project: Omit<Project, 'id'>) {
	if (!isProjectId(id)) return false;

	const { rowCount } = await pool.query(
		`UPDATE projects
		 SET name = $3, description = $4, center_longitude = $5, center_latitude = $6, map_style = $7,
		     default_zoom=$8, dori_identify_ppm=$9, dori_recognize_ppm=$10, dori_observe_ppm=$11, dori_detect_ppm=$12, updated_at=now()
		 WHERE id = $1 AND owner_id = $2`,
		[id, ownerId, project.name, project.description, project.longitude, project.latitude, project.mapStyle, project.zoom, ...project.thresholds]
	);
	return rowCount === 1;
}

export async function deleteProject(ownerId: string, id: string) {
	if (!isProjectId(id)) return false;

	const { rowCount } = await pool.query('DELETE FROM projects WHERE id = $1 AND owner_id = $2', [id, ownerId]);
	return rowCount === 1;
}
