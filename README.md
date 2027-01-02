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

For a fresh database, apply the consolidated schema once:

```powershell
& 'C:\Program Files\PostgreSQL\17\bin\psql.exe' -h localhost -p 5432 -U cctv_app -d cctv_designer -v ON_ERROR_STOP=1 -f migrations/baseline.sql
```

The baseline includes the final schema from migrations 001–016. The numbered
migrations are retained for upgrades of existing databases.

Alternatively, restore your existing database backup into `cctv_designer`. If restoring
from a backup, also copy the existing camera model photos directory to
`frontend/.camera-model-photos` (or the path set by `CAMERA_MODEL_PHOTO_DIR`).

### Project schema upgrade

Migration `016_final_project_schema.sql` replaces the four legacy design tables with
projects, folders and seven independent PostGIS element tables. It locks and checks
the project table before making changes and aborts if any designs exist. Back up the
database first. An existing database containing designs needs a separate data conversion
before this version can be used. Run the migration once after 015.

Use an approved standard account to open the designer. Administrators manage the
camera catalog and approve accounts. Set opening zoom on creation and edit DORI
thresholds in Project settings. Use Draw to place shapes. For paths and polygons,
choose at least three points and select Finish. Save commits the current design,
including confirmed subtree deletions. A blank canvas is available if the configured
basemap service is offline.

### Create the initial application administrator

For a fresh database, apply the consolidated schema, start the application and register
an account using your preferred email address and password. Then run:

```powershell
& 'C:\Program Files\PostgreSQL\17\bin\psql.exe' -h localhost -p 5432 -U cctv_app -d cctv_designer -f scripts/create_initial_admin.sql
```

Enter the registered email address when prompted. The script approves and
activates that account and assigns it the admin role. Sign in with the email
and password used during registration.

Existing administrator accounts are included in restored database backups.
