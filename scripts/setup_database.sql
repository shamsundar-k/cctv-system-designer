\set ON_ERROR_STOP on

-- Run with psql as a PostgreSQL administrator, connected to the postgres database.
SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'cctv_app') AS role_exists
\gset

\if :role_exists
    \echo Role cctv_app already exists. Keeping its current password.
\else
    BEGIN;
    CREATE ROLE cctv_app WITH LOGIN;
    \echo Choose the password for cctv_app and use the same value in frontend/.env.
    \password cctv_app
    COMMIT;
\endif

SELECT 'CREATE DATABASE cctv_designer OWNER cctv_app'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'cctv_designer')
\gexec

-- PostGIS must be installed on the server. Creating it as an administrator
-- allows the application user to run the project migrations afterwards.
\connect cctv_designer
CREATE EXTENSION IF NOT EXISTS postgis;

\echo Database setup complete.
