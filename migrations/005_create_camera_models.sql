CREATE TABLE camera_makes (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(150) NOT NULL UNIQUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE camera_model (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    make_id BIGINT NOT NULL REFERENCES camera_makes(id) ON DELETE RESTRICT,
    model VARCHAR(200) NOT NULL,
    sensor_size TEXT NOT NULL,
    resolution_mp NUMERIC(8, 3) NOT NULL CHECK (resolution_mp > 0),
    resolution_x INTEGER NOT NULL CHECK (resolution_x > 0),
    resolution_y INTEGER NOT NULL CHECK (resolution_y > 0),
    focal_length_min_mm NUMERIC(8, 3) NOT NULL CHECK (focal_length_min_mm >= 0),
    focal_length_max_mm NUMERIC(8, 3) NOT NULL CHECK (focal_length_max_mm >= focal_length_min_mm),
    ir_range_min_m NUMERIC(8, 3) CHECK (ir_range_min_m >= 0),
    ir_range_max_m NUMERIC(8, 3) CHECK (ir_range_max_m >= 0),
    fov_horizontal_min_deg NUMERIC(7, 3) NOT NULL CHECK (fov_horizontal_min_deg >= 0),
    fov_horizontal_max_deg NUMERIC(7, 3) NOT NULL CHECK (fov_horizontal_max_deg >= fov_horizontal_min_deg),
    fov_vertical_min_deg NUMERIC(7, 3) NOT NULL CHECK (fov_vertical_min_deg >= 0),
    fov_vertical_max_deg NUMERIC(7, 3) NOT NULL CHECK (fov_vertical_max_deg >= fov_vertical_min_deg),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT camera_model_make_model_unique UNIQUE (make_id, model),
    CONSTRAINT camera_model_ir_range_order_check CHECK (
        ir_range_min_m IS NULL OR ir_range_max_m IS NULL OR ir_range_max_m >= ir_range_min_m
    )
);

CREATE INDEX camera_model_make_id_idx ON camera_model(make_id);
