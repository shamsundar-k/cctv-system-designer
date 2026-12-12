BEGIN;

LOCK TABLE camera_model IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM camera_model) THEN
        RAISE EXCEPTION 'The camera model catalog must be empty before applying this migration.'
            USING HINT = 'Clear the camera models, then rerun the migration. Camera makes can be kept.';
    END IF;
END;
$$;

ALTER TABLE camera_model
    ADD COLUMN sensor_width_mm NUMERIC(8, 3),
    ADD COLUMN sensor_height_mm NUMERIC(8, 3),
    -- Stored in wide width/height, then tele width/height order. Fixed lenses have one pair.
    ADD COLUMN estimated_sensor_dimensions_mm DOUBLE PRECISION[],
    -- Focal minimum/maximum, horizontal minimum/maximum, then vertical minimum/maximum.
    ADD COLUMN estimated_sensor_specifications NUMERIC[];

COMMIT;
