BEGIN;

-- Requires the PostGIS extension to be available on the PostgreSQL server.
CREATE EXTENSION IF NOT EXISTS postgis;

-- A folder belongs to one project. Nested folders must belong to that same project.
CREATE TABLE project_folders (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    parent_id BIGINT,
    name VARCHAR(100) NOT NULL CHECK (char_length(btrim(name)) > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (project_id, id),
    FOREIGN KEY (project_id, parent_id) REFERENCES project_folders(project_id, id),
    CHECK (parent_id IS NULL OR parent_id <> id)
);

CREATE INDEX project_folders_parent_idx ON project_folders (project_id, parent_id);

-- Shared identity, location, organization and appearance for every map element.
-- Coordinates use WGS 84 longitude/latitude (SRID 4326), limited to the map's
-- Web Mercator latitude range. Circles drawn in the map editor are polygons.
CREATE TABLE project_elements (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    folder_id BIGINT,
    element_type TEXT NOT NULL CHECK (element_type IN ('camera', 'line', 'polygon', 'measurement')),
    camera_element_id BIGINT GENERATED ALWAYS AS (
        CASE WHEN element_type = 'camera' THEN id END
    ) STORED,
    name VARCHAR(100) NOT NULL CHECK (char_length(btrim(name)) > 0),
    geometry GEOMETRY(Geometry, 4326) NOT NULL,
    style JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(style) = 'object'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (id, element_type),
    FOREIGN KEY (project_id, folder_id) REFERENCES project_folders(project_id, id),
    CONSTRAINT project_elements_geometry_check CHECK (
        NOT ST_IsEmpty(geometry)
        AND ST_IsValid(geometry)
        AND ST_CoveredBy(geometry, ST_MakeEnvelope(-180, -85.051129, 180, 85.051129, 4326))
        AND CASE element_type
            WHEN 'camera' THEN ST_GeometryType(geometry) = 'ST_Point'
            WHEN 'line' THEN ST_GeometryType(geometry) = 'ST_LineString'
            WHEN 'polygon' THEN ST_GeometryType(geometry) = 'ST_Polygon'
            WHEN 'measurement' THEN ST_GeometryType(geometry) = 'ST_LineString'
        END
    )
);

CREATE INDEX project_elements_project_type_idx ON project_elements (project_id, element_type);
CREATE INDEX project_elements_folder_idx ON project_elements (project_id, folder_id);
CREATE INDEX project_elements_geometry_idx ON project_elements USING GIST (geometry);

-- Camera-specific settings use the same identity as the common element.
-- A camera must be selected from the catalog before placement. Administrator-created
-- generic models are ordinary catalog models. The application creates its element
-- and camera records together in one transaction.
CREATE TABLE project_cameras (
    element_id BIGINT PRIMARY KEY,
    element_type TEXT NOT NULL DEFAULT 'camera' CHECK (element_type = 'camera'),
    camera_model_id BIGINT NOT NULL REFERENCES camera_model(id) ON DELETE RESTRICT,

    mount_height_m NUMERIC(8, 3) NOT NULL DEFAULT 4 CHECK (mount_height_m BETWEEN 0.1 AND 100),
    bearing_deg NUMERIC(9, 6) NOT NULL DEFAULT 0 CHECK (bearing_deg >= 0 AND bearing_deg < 360),

    -- Target aiming derives tilt from target height, distance and vertical FOV.
    -- Direct tilt aiming stores tilt instead. Target distance is also the planning limit.
    aim_mode TEXT NOT NULL DEFAULT 'target' CHECK (aim_mode IN ('target', 'tilt')),
    target_distance_m NUMERIC(12, 3) NOT NULL DEFAULT 30
        CHECK (target_distance_m > 0 AND target_distance_m <> 'NaN'::numeric),
    target_height_m NUMERIC(12, 3) DEFAULT 0
        CHECK (target_height_m >= 0 AND target_height_m <> 'NaN'::numeric),
    tilt_down_deg NUMERIC(9, 6) CHECK (tilt_down_deg BETWEEN -90 AND 90),
    CONSTRAINT project_cameras_aim_check CHECK (
        (aim_mode = 'target' AND target_height_m IS NOT NULL AND tilt_down_deg IS NULL)
        OR (aim_mode = 'tilt' AND target_height_m IS NULL AND tilt_down_deg IS NOT NULL)
    ),

    -- Lens specifications, resolution and model name are read from camera_model.
    -- Only the selected focal length varies between placements of the same model.
    focal_length_mm NUMERIC(8, 3) NOT NULL CHECK (focal_length_mm > 0 AND focal_length_mm <> 'NaN'::numeric),

    -- Persist adjustable DORI thresholds, not the derived coverage geometry or distances.
    dori_identify_ppm NUMERIC(10, 3) NOT NULL DEFAULT 250,
    dori_recognize_ppm NUMERIC(10, 3) NOT NULL DEFAULT 125,
    dori_observe_ppm NUMERIC(10, 3) NOT NULL DEFAULT 62.5,
    dori_detect_ppm NUMERIC(10, 3) NOT NULL DEFAULT 25,
    CONSTRAINT project_cameras_dori_check CHECK (
        dori_identify_ppm <> 'NaN'::numeric
        AND dori_identify_ppm > dori_recognize_ppm
        AND dori_recognize_ppm > dori_observe_ppm
        AND dori_observe_ppm > dori_detect_ppm
        AND dori_detect_ppm > 0
    ),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (element_id, element_type) REFERENCES project_elements(id, element_type) ON DELETE CASCADE
);

CREATE INDEX project_cameras_model_idx ON project_cameras (camera_model_id);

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

-- Every camera element must have its camera settings when the transaction commits.
-- Other element types have a NULL camera_element_id and need no camera settings.
ALTER TABLE project_elements
    ADD CONSTRAINT project_elements_camera_fk
    FOREIGN KEY (camera_element_id) REFERENCES project_cameras(element_id)
    DEFERRABLE INITIALLY DEFERRED;

COMMIT;
