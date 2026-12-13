BEGIN;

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

COMMIT;
