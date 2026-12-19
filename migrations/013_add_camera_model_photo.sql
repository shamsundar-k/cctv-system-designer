ALTER TABLE camera_model
    ADD COLUMN photo_key TEXT UNIQUE,
    ADD CONSTRAINT camera_model_photo_key_format CHECK (
        photo_key ~ '^camera-model-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$'
    );
