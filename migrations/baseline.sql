-- Consolidated schema for a new, empty database.
-- Supersedes migrations 001 through 016 for fresh installations.
-- Run as the database owner after PostGIS is installed on the server.
BEGIN;

CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE users (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username VARCHAR(100) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    role VARCHAR(20) NOT NULL DEFAULT 'user',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    approval_status TEXT NOT NULL DEFAULT 'approved',
    rejection_reason TEXT,
    CONSTRAINT users_email_normalized_check CHECK (email <> '' AND email = LOWER(BTRIM(email))),
    CONSTRAINT users_role_check CHECK (role IN ('admin', 'user')),
    CONSTRAINT users_approval_status_check CHECK (approval_status IN ('pending', 'approved', 'rejected')),
    CONSTRAINT users_unapproved_access_check CHECK (
        approval_status = 'approved' OR (role = 'user' AND NOT is_active)
    ),
    CONSTRAINT users_rejection_reason_check CHECK (
        (approval_status = 'rejected'
            AND rejection_reason IS NOT NULL
            AND char_length(btrim(rejection_reason)) BETWEEN 1 AND 500)
        OR (approval_status <> 'rejected' AND rejection_reason IS NULL)
    )
);

CREATE UNIQUE INDEX users_email_lower_unique_idx ON users (LOWER(email));
CREATE UNIQUE INDEX users_username_lower_unique_idx ON users (LOWER(username));
CREATE INDEX users_role_idx ON users(role);
CREATE INDEX users_is_active_idx ON users(is_active);
CREATE INDEX users_pending_approval_idx ON users (created_at, id) WHERE approval_status = 'pending';

CREATE TABLE user_sessions (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash CHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX user_sessions_user_id_idx ON user_sessions(user_id);
CREATE INDEX user_sessions_expires_at_idx ON user_sessions(expires_at);

CREATE TABLE admin_audit_log (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    actor_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    actor_username VARCHAR(100),
    target_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    target_username VARCHAR(100),
    action VARCHAR(50) NOT NULL,
    details JSONB NOT NULL DEFAULT '{}'::JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX admin_audit_log_created_at_idx ON admin_audit_log(created_at DESC);
CREATE INDEX admin_audit_log_actor_user_id_idx ON admin_audit_log(actor_user_id);
CREATE INDEX admin_audit_log_target_user_id_idx ON admin_audit_log(target_user_id);

CREATE TABLE password_reset_requests (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    temporary_password_hash TEXT,
    temporary_password_expires_at TIMESTAMPTZ,
    recovery_token_hash CHAR(64) UNIQUE,
    recovery_expires_at TIMESTAMPTZ,
    CHECK ((temporary_password_hash IS NULL) = (temporary_password_expires_at IS NULL)),
    CHECK ((recovery_token_hash IS NULL) = (recovery_expires_at IS NULL)),
    CHECK (recovery_token_hash IS NULL OR temporary_password_hash IS NOT NULL),
    CHECK (recovery_expires_at IS NULL OR recovery_expires_at <= temporary_password_expires_at)
);

CREATE INDEX password_reset_requests_queue_idx
    ON password_reset_requests (requested_at, id)
    WHERE temporary_password_hash IS NULL;

CREATE TABLE auth_rate_limit_buckets (
    action TEXT NOT NULL,
    subject_hash CHAR(64) NOT NULL,
    window_started_at TIMESTAMPTZ NOT NULL,
    attempts INTEGER NOT NULL CHECK (attempts > 0),
    PRIMARY KEY (action, subject_hash, window_started_at)
);

CREATE INDEX auth_rate_limit_buckets_expiry_idx
    ON auth_rate_limit_buckets (window_started_at);

-- Camera catalog.

CREATE TABLE camera_makes (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(150) NOT NULL UNIQUE,
    CONSTRAINT camera_makes_name_standardized_check CHECK (name = UPPER(BTRIM(name))),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE camera_model (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    make_id BIGINT NOT NULL REFERENCES camera_makes(id) ON DELETE RESTRICT,
    model VARCHAR(200) NOT NULL,
    sensor_size TEXT NOT NULL,
    sensor_width_mm NUMERIC(8, 3),
    sensor_height_mm NUMERIC(8, 3),
    -- Wide width/height, followed by tele width/height for a zoom lens.
    estimated_sensor_dimensions_mm DOUBLE PRECISION[],
    photo_key TEXT UNIQUE,
    resolution_mp NUMERIC(8, 3) NOT NULL CHECK (resolution_mp > 0 AND resolution_mp < 'Infinity'::numeric),
    resolution_x INTEGER NOT NULL CHECK (resolution_x > 0),
    resolution_y INTEGER NOT NULL CHECK (resolution_y > 0),
    focal_length_min_mm NUMERIC(8, 3) NOT NULL CHECK (focal_length_min_mm >= 0 AND focal_length_min_mm < 'Infinity'::numeric),
    focal_length_max_mm NUMERIC(8, 3) NOT NULL CHECK (focal_length_max_mm >= focal_length_min_mm AND focal_length_max_mm < 'Infinity'::numeric),
    ir_range_min_m NUMERIC(8, 3) CHECK (ir_range_min_m >= 0 AND ir_range_min_m < 'Infinity'::numeric),
    ir_range_max_m NUMERIC(8, 3) CHECK (ir_range_max_m >= 0 AND ir_range_max_m < 'Infinity'::numeric),
    fov_horizontal_min_deg NUMERIC(7, 3) NOT NULL CHECK (fov_horizontal_min_deg >= 0 AND fov_horizontal_min_deg < 'Infinity'::numeric),
    fov_horizontal_max_deg NUMERIC(7, 3) NOT NULL CHECK (fov_horizontal_max_deg >= fov_horizontal_min_deg AND fov_horizontal_max_deg < 'Infinity'::numeric),
    fov_vertical_min_deg NUMERIC(7, 3) NOT NULL CHECK (fov_vertical_min_deg >= 0 AND fov_vertical_min_deg < 'Infinity'::numeric),
    fov_vertical_max_deg NUMERIC(7, 3) NOT NULL CHECK (fov_vertical_max_deg >= fov_vertical_min_deg AND fov_vertical_max_deg < 'Infinity'::numeric),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT camera_model_name_standardized_check CHECK (model = UPPER(BTRIM(model))),
    CONSTRAINT camera_model_photo_key_format CHECK (
        photo_key ~ '^camera-model-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$'
    ),
    CONSTRAINT camera_model_make_model_unique UNIQUE (make_id, model),
    CONSTRAINT camera_model_ir_range_order_check CHECK (
        ir_range_min_m IS NULL OR ir_range_max_m IS NULL OR ir_range_max_m >= ir_range_min_m
    )
);

CREATE INDEX camera_model_make_id_idx ON camera_model(make_id);

-- Project design and spatial elements.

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
 PERFORM id FROM projects WHERE id=NEW.project_id FOR NO KEY UPDATE;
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

-- Validate the selected focal length and optical specifications using the catalog.
-- A CHECK constraint cannot reference another table, so triggers enforce this rule
-- both when placing a camera and when changing a referenced catalog model.
CREATE FUNCTION camera_model_supports_focal_length(model_record camera_model, selected_focal_length NUMERIC)
RETURNS BOOLEAN
LANGUAGE SQL IMMUTABLE
AS $$
    SELECT (
        (model_record).focal_length_min_mm > 0
        AND (model_record).focal_length_max_mm <> 'NaN'::numeric
        AND selected_focal_length BETWEEN (model_record).focal_length_min_mm AND (model_record).focal_length_max_mm
        AND (model_record).fov_horizontal_min_deg > 0
        AND (model_record).fov_horizontal_max_deg < 180
        AND (model_record).fov_horizontal_min_deg <= (model_record).fov_horizontal_max_deg
        AND (model_record).fov_vertical_min_deg > 0
        AND (model_record).fov_vertical_max_deg < 180
        AND (model_record).fov_vertical_min_deg <= (model_record).fov_vertical_max_deg
        AND ((model_record).focal_length_min_mm <> (model_record).focal_length_max_mm OR (
            (model_record).fov_horizontal_min_deg = (model_record).fov_horizontal_max_deg
            AND (model_record).fov_vertical_min_deg = (model_record).fov_vertical_max_deg
        ))
        AND (model_record).resolution_x > 0
        AND (model_record).resolution_y > 0
    ) IS TRUE;
$$;

CREATE FUNCTION validate_project_camera_optics()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    selected_model camera_model%ROWTYPE;
BEGIN
    SELECT * INTO selected_model
    FROM camera_model
    WHERE id = NEW.camera_model_id
    FOR SHARE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Select an existing camera model.' USING ERRCODE = '23503';
    END IF;

    IF NOT camera_model_supports_focal_length(selected_model, NEW.focal_length_mm) THEN
        RAISE EXCEPTION 'The selected camera model has invalid optics or does not support the selected focal length.'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER project_cameras_validate_optics
BEFORE INSERT OR UPDATE OF camera_model_id, focal_length_mm ON project_cameras
FOR EACH ROW EXECUTE FUNCTION validate_project_camera_optics();

CREATE FUNCTION validate_referenced_camera_model_optics()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM project_cameras
        WHERE camera_model_id = NEW.id
          AND NOT camera_model_supports_focal_length(NEW, focal_length_mm)
    ) THEN
        RAISE EXCEPTION 'The optical changes would invalidate a camera already placed in a project.'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER camera_model_validate_project_optics
AFTER UPDATE OF focal_length_min_mm, focal_length_max_mm, fov_horizontal_min_deg,
    fov_horizontal_max_deg, fov_vertical_min_deg, fov_vertical_max_deg, resolution_x, resolution_y ON camera_model
FOR EACH ROW EXECUTE FUNCTION validate_referenced_camera_model_optics();

COMMIT;
