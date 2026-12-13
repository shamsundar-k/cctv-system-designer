BEGIN;

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'approved',
    ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

-- Preserve approval decisions when completing a partially applied migration.
ALTER TABLE users
    ALTER COLUMN approval_status SET DEFAULT 'approved',
    ALTER COLUMN approval_status SET NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'users'::regclass AND conname = 'users_approval_status_check'
    ) THEN
        ALTER TABLE users ADD CONSTRAINT users_approval_status_check
            CHECK (approval_status IN ('pending', 'approved', 'rejected'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'users'::regclass AND conname = 'users_unapproved_access_check'
    ) THEN
        ALTER TABLE users ADD CONSTRAINT users_unapproved_access_check
            CHECK (approval_status = 'approved' OR (role = 'user' AND NOT is_active));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'users'::regclass AND conname = 'users_rejection_reason_check'
    ) THEN
        ALTER TABLE users ADD CONSTRAINT users_rejection_reason_check
            CHECK (
                (approval_status = 'rejected'
                    AND rejection_reason IS NOT NULL
                    AND char_length(btrim(rejection_reason)) BETWEEN 1 AND 500)
                OR (approval_status <> 'rejected' AND rejection_reason IS NULL)
            );
    END IF;
END;
$$;

ALTER TABLE users
    VALIDATE CONSTRAINT users_approval_status_check,
    VALIDATE CONSTRAINT users_unapproved_access_check,
    VALIDATE CONSTRAINT users_rejection_reason_check;

CREATE INDEX IF NOT EXISTS users_pending_approval_idx
    ON users (created_at, id)
    WHERE approval_status = 'pending';

COMMIT;
