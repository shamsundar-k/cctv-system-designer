# cctv-system-designer

## Development database setup

Install PostgreSQL 17 and PostGIS on the new machine. From the repository root,
run the following command in PowerShell:

```powershell
& 'C:\Program Files\PostgreSQL\17\bin\psql.exe' -h localhost -p 5432 -U postgres -d postgres -f scripts/setup_database.sql
```

Enter the PostgreSQL administrator password when prompted, then choose the
password for the `cctv_app` database user. The script creates the `cctv_designer`
database owned by that user and enables PostGIS. Existing roles and databases
are preserved when the script is rerun.

Copy `frontend/.env.example` to `frontend/.env` and set `PGPASSWORD` to the
password chosen for `cctv_app`.

Restore your existing database backup into `cctv_designer`, or apply the SQL
files in `migrations/` in numerical order for a fresh database. If restoring
from a backup, also copy the existing camera model photos directory to
`frontend/.camera-model-photos` (or the path set by `CAMERA_MODEL_PHOTO_DIR`).

### Create the initial application administrator

For a fresh database, apply all migrations, start the application and register
an account using your preferred email address and password. Then run:

```powershell
& 'C:\Program Files\PostgreSQL\17\bin\psql.exe' -h localhost -p 5432 -U cctv_app -d cctv_designer -f scripts/create_initial_admin.sql
```

Enter the registered email address when prompted. The script approves and
activates that account and assigns it the admin role. Sign in with the email
and password used during registration.

Existing administrator accounts are included in restored database backups.
