BEGIN;

DO $$
DECLARE
	missing_email_count INTEGER;
	duplicate_email_count INTEGER;
	duplicate_username_count INTEGER;
BEGIN
	SELECT COUNT(*)
	INTO missing_email_count
	FROM users
	WHERE email IS NULL OR btrim(email) = '';

	IF missing_email_count > 0 THEN
		RAISE EXCEPTION
			'Cannot enforce email-only login: % user(s) have a missing or blank email address. Backfill users.email before running this migration.',
			missing_email_count;
	END IF;

	SELECT COUNT(*)
	INTO duplicate_email_count
	FROM (
		SELECT LOWER(btrim(email))
		FROM users
		GROUP BY LOWER(btrim(email))
		HAVING COUNT(*) > 1
	) AS dup_emails;

	IF duplicate_email_count > 0 THEN
		RAISE EXCEPTION
			'Cannot enforce email-only login: found % case-insensitive duplicate email group(s). Deduplicate users.email before running this migration.',
			duplicate_email_count;
	END IF;

	SELECT COUNT(*)
	INTO duplicate_username_count
	FROM (
		SELECT LOWER(username)
		FROM users
		GROUP BY LOWER(username)
		HAVING COUNT(*) > 1
	) AS dup_usernames;

	IF duplicate_username_count > 0 THEN
		RAISE EXCEPTION
			'Cannot add case-insensitive username unique index: found % duplicate username group(s). Deduplicate users.username before running this migration.',
			duplicate_username_count;
	END IF;
END;
$$;

-- Normalize existing email addresses to lowercase without surrounding whitespace.
UPDATE users
SET email = LOWER(btrim(email))
WHERE email IS DISTINCT FROM LOWER(btrim(email));

-- Require an email address for every account now that login uses email only.
ALTER TABLE users
	ALTER COLUMN email SET NOT NULL;

-- Enforce case-insensitive uniqueness at the database level so registration
-- no longer depends solely on application-level checks.
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_unique_idx
	ON users (LOWER(email));

CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower_unique_idx
	ON users (LOWER(username));

COMMIT;
