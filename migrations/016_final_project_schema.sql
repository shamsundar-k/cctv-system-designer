BEGIN;
LOCK TABLE projects IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS (SELECT FROM projects) THEN
  RAISE EXCEPTION '016 requires an empty design database. Export and migrate existing projects first.';
 END IF;
END $$;
DROP TABLE project_cameras, project_elements, project_folders, projects;

CREATE TABLE projects (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 owner_id bigint NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 name varchar(100) NOT NULL CHECK (btrim(name) <> ''),
 description text CHECK (length(description)<=500),
 map_style text NOT NULL DEFAULT 'basic' CHECK (map_style IN ('basic','dark-matter','osm-bright','positron')),
 center_longitude float8 NOT NULL CHECK (center_longitude BETWEEN -180 AND 180),
 center_latitude float8 NOT NULL CHECK (center_latitude BETWEEN -85.051129 AND 85.051129),
 default_zoom float8 NOT NULL DEFAULT 16 CHECK (default_zoom BETWEEN 0 AND 22),
 dori_detect_ppm numeric(10,3) NOT NULL DEFAULT 25,
 dori_observe_ppm numeric(10,3) NOT NULL DEFAULT 62.5,
 dori_recognize_ppm numeric(10,3) NOT NULL DEFAULT 125,
 dori_identify_ppm numeric(10,3) NOT NULL DEFAULT 250,
 CHECK (0 < dori_detect_ppm AND dori_detect_ppm < dori_observe_ppm
    AND dori_observe_ppm < dori_recognize_ppm AND dori_recognize_ppm < dori_identify_ppm
    AND dori_identify_ppm < 'Infinity'::numeric),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX projects_owner_created_idx ON projects(owner_id,created_at DESC,id DESC);

CREATE TABLE project_folders (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 project_id bigint NOT NULL REFERENCES projects ON DELETE CASCADE,
 parent_id bigint,
 name varchar(100) NOT NULL CHECK (btrim(name)<>''),
 style jsonb CHECK(jsonb_typeof(style)='object'),
 UNIQUE(project_id,id),
 FOREIGN KEY(project_id,parent_id) REFERENCES project_folders(project_id,id) ON DELETE CASCADE
);
CREATE INDEX project_folders_parent_idx ON project_folders(project_id,parent_id);

CREATE FUNCTION check_folder_tree() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 PERFORM id FROM projects WHERE id=NEW.project_id FOR UPDATE;
 IF EXISTS (
  WITH RECURSIVE ancestors(id) AS (
   SELECT NEW.parent_id UNION
   SELECT f.parent_id FROM project_folders f JOIN ancestors a ON a.id=f.id WHERE f.project_id=NEW.project_id
  ) SELECT FROM ancestors WHERE id=NEW.id
 ) THEN RAISE EXCEPTION 'Circular folder hierarchy' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER folder_tree AFTER INSERT OR UPDATE OF parent_id,project_id ON project_folders
 FOR EACH ROW WHEN (NEW.parent_id IS NOT NULL) EXECUTE FUNCTION check_folder_tree();

-- Generate independent tables from the same set of constraints.
DO $$
DECLARE
 kind text;
 gis text;
 tbl text;
BEGIN
 FOREACH kind IN ARRAY ARRAY['camera','marker','line','path','polygon','rectangle','circle'] LOOP
  tbl := 'project_' || kind || 's';
  gis := CASE WHEN kind IN ('line','path') THEN 'LineString'
              WHEN kind IN ('polygon','rectangle') THEN 'Polygon' ELSE 'Point' END;
  EXECUTE format($ddl$
   CREATE TABLE %I (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    project_id bigint NOT NULL REFERENCES projects ON DELETE CASCADE,
    folder_id bigint,
    FOREIGN KEY(project_id,folder_id) REFERENCES project_folders(project_id,id) ON DELETE CASCADE,
    name varchar(100) NOT NULL CHECK(btrim(name)<>''),
    geometry geometry(%s,4326) NOT NULL,
    geometry_type text GENERATED ALWAYS AS (substr(ST_GeometryType(geometry),4)) STORED,
    style jsonb CHECK(jsonb_typeof(style)='object'),
    CHECK (NOT ST_IsEmpty(geometry) AND ST_IsValid(geometry)
       AND ST_XMin(geometry)>=-180 AND ST_XMax(geometry)<=180
       AND ST_YMin(geometry)>=-85.051129 AND ST_YMax(geometry)<=85.051129)
   );
   CREATE INDEX ON %I(project_id,folder_id);
   CREATE INDEX ON %I USING gist(geometry);
  $ddl$,tbl,gis,tbl,tbl);
 END LOOP;
END $$;
ALTER TABLE project_lines ADD CHECK (ST_NPoints(geometry)=2 AND NOT ST_Equals(ST_StartPoint(geometry),ST_EndPoint(geometry)));
ALTER TABLE project_paths ADD CHECK (ST_NPoints(geometry)>=3 AND ST_NPoints(ST_RemoveRepeatedPoints(geometry))=ST_NPoints(geometry));
ALTER TABLE project_rectangles ADD CHECK (ST_NRings(geometry)=1 AND ST_NPoints(geometry)=5 AND ST_Equals(geometry,ST_Envelope(geometry)));
ALTER TABLE project_circles ADD COLUMN radius_m float8 NOT NULL CHECK(radius_m>0 AND radius_m<'Infinity');
ALTER TABLE project_cameras
 ADD COLUMN camera_model_id bigint NOT NULL REFERENCES camera_model ON DELETE RESTRICT,
 ADD COLUMN focal_length_mm numeric(8,3) NOT NULL CHECK(focal_length_mm>0 AND focal_length_mm<'Infinity'),
 ADD COLUMN mount_height_m numeric(8,3) NOT NULL CHECK(mount_height_m BETWEEN 0.1 AND 100),
 ADD COLUMN bearing_deg numeric(9,6) NOT NULL CHECK(bearing_deg>=0 AND bearing_deg<360),
 ADD COLUMN target_distance_m numeric(12,3) NOT NULL CHECK(target_distance_m>0 AND target_distance_m<'Infinity'),
 ADD COLUMN target_height_m numeric(12,3) NOT NULL CHECK(target_height_m>=0 AND target_height_m<'Infinity');
CREATE INDEX ON project_cameras(camera_model_id);
-- Reuse both model and placement validation functions from migration 014.
CREATE TRIGGER project_cameras_validate_optics BEFORE INSERT OR UPDATE OF camera_model_id,focal_length_mm
 ON project_cameras FOR EACH ROW EXECUTE FUNCTION validate_project_camera_optics();
COMMIT;
