ALTER TABLE users
ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'user',
ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE,
ADD CONSTRAINT users_role_check CHECK (role IN ('admin', 'user'));

CREATE INDEX users_role_idx ON users(role);
CREATE INDEX users_is_active_idx ON users(is_active);

CREATE TABLE admin_audit_log (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    actor_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    actor_username VARCHAR(100),
    target_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    target_username VARCHAR(100),
    action VARCHAR(50) NOT NULL,
    details JSONB NOT NULL DEFAULT '{}'::JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX admin_audit_log_created_at_idx ON admin_audit_log(created_at DESC);
CREATE INDEX admin_audit_log_actor_user_id_idx ON admin_audit_log(actor_user_id);
CREATE INDEX admin_audit_log_target_user_id_idx ON admin_audit_log(target_user_id);
