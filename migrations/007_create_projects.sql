CREATE TABLE projects (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    owner_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    name VARCHAR(100) NOT NULL CHECK (char_length(btrim(name)) > 0),
    description VARCHAR(500) NOT NULL DEFAULT '',
    center_longitude DOUBLE PRECISION NOT NULL CHECK (center_longitude BETWEEN -180 AND 180),
    center_latitude DOUBLE PRECISION NOT NULL CHECK (center_latitude BETWEEN -85.051129 AND 85.051129),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX projects_owner_created_idx ON projects (owner_id, created_at DESC, id DESC);
