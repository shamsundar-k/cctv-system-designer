ALTER TABLE projects
    ADD COLUMN map_style TEXT NOT NULL DEFAULT 'basic',
    ADD CONSTRAINT projects_map_style_check
        CHECK (map_style IN ('basic', 'dark-matter', 'osm-bright', 'positron'));
