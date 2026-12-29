\set ON_ERROR_STOP on

-- Run after applying all migrations and registering an account in the app.
\prompt 'Registered email address: ' admin_email

UPDATE users
SET role = 'admin',
    is_active = TRUE,
    approval_status = 'approved',
    rejection_reason = NULL
WHERE email = LOWER(btrim(:'admin_email'))
RETURNING email AS promoted_email
\gset

\echo Administrator account enabled for :promoted_email
