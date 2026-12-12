BEGIN;

LOCK TABLE camera_model IN ACCESS EXCLUSIVE MODE;

ALTER TABLE camera_model
    DROP CONSTRAINT IF EXISTS camera_model_sensor_dimensions_check,
    DROP CONSTRAINT IF EXISTS camera_model_sensor_estimate_check,
    ALTER COLUMN estimated_sensor_dimensions_mm DROP EXPRESSION IF EXISTS;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_attribute
        WHERE attrelid = 'camera_model'::regclass
            AND attname = 'estimated_sensor_specifications' AND NOT attisdropped
    ) THEN
        -- Keep estimates produced from the current model and discard stale estimates from the lab.
        UPDATE camera_model SET estimated_sensor_dimensions_mm = NULL
        WHERE estimated_sensor_dimensions_mm IS NOT NULL
            AND estimated_sensor_specifications IS DISTINCT FROM ARRAY[
                focal_length_min_mm, focal_length_max_mm,
                fov_horizontal_min_deg, fov_horizontal_max_deg,
                fov_vertical_min_deg, fov_vertical_max_deg
            ];

        ALTER TABLE camera_model DROP COLUMN estimated_sensor_specifications;
    END IF;
END;
$$;

DROP FUNCTION IF EXISTS estimate_camera_sensor_dimensions_mm(NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC);

COMMIT;
