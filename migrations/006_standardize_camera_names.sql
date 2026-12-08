BEGIN;

LOCK TABLE camera_makes, camera_model IN SHARE ROW EXCLUSIVE MODE;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM camera_makes
        GROUP BY UPPER(BTRIM(name))
        HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION 'Camera makes contain names that would become duplicates after uppercasing and trimming.'
            USING HINT = 'Resolve the duplicate makes before applying this migration.';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM camera_model
        GROUP BY make_id, UPPER(BTRIM(model))
        HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION 'A camera make has model names that would become duplicates after uppercasing and trimming.'
            USING HINT = 'Resolve the duplicate model names before applying this migration.';
    END IF;
END;
$$;

UPDATE camera_makes
SET name = UPPER(BTRIM(name)), updated_at = NOW()
WHERE name IS DISTINCT FROM UPPER(BTRIM(name));

UPDATE camera_model
SET model = UPPER(BTRIM(model)), updated_at = NOW()
WHERE model IS DISTINCT FROM UPPER(BTRIM(model));

ALTER TABLE camera_makes
    ADD CONSTRAINT camera_makes_name_standardized_check CHECK (name = UPPER(BTRIM(name)));

ALTER TABLE camera_model
    ADD CONSTRAINT camera_model_name_standardized_check CHECK (model = UPPER(BTRIM(model)));

COMMIT;
