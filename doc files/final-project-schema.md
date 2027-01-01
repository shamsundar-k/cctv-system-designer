# Project and map schema

This document defines the target PostgreSQL and PostGIS schema for projects, folders, and map elements.

## `projects`

One row represents one design and its opening map view.

| Column | Type | Rule |
|---|---|---|
| `id` | `BIGINT` | Generated primary key |
| `owner_id` | `BIGINT` | Required reference to `users.id` |
| `name` | `VARCHAR(100)` | Required and nonblank |
| `description` | `TEXT` | Optional, up to 500 characters |
| `map_style` | `TEXT` | Required. One of `basic`, `dark-matter`, `osm-bright`, or `positron`. Defaults to `basic` |
| `center_longitude` | `DOUBLE PRECISION` | Required. Between −180 and 180 |
| `center_latitude` | `DOUBLE PRECISION` | Required. Between −85.051129 and 85.051129 |
| `default_zoom` | `DOUBLE PRECISION` | Required. Defaults to 16, the current opening zoom. Supports fractional values within the map's supported range |
| `dori_detect_ppm` | `NUMERIC(10,3)` | Required. Defaults to 25 pixels per metre |
| `dori_observe_ppm` | `NUMERIC(10,3)` | Required. Defaults to 62.5 pixels per metre |
| `dori_recognize_ppm` | `NUMERIC(10,3)` | Required. Defaults to 125 pixels per metre |
| `dori_identify_ppm` | `NUMERIC(10,3)` | Required. Defaults to 250 pixels per metre |
| `created_at` | `TIMESTAMPTZ` | Set on creation |
| `updated_at` | `TIMESTAMPTZ` | Set on creation and refreshed when project properties are saved |

Create Project saves the name, description, map style, center, and default zoom. Project Properties edits those fields and the DORI thresholds. Opening the project uses the saved style, center, and zoom. Panning and zooming during a session affect only the current view.

All cameras in the project use its four DORI thresholds. The database requires finite values in this order: `0 < detect < observe < recognize < identify`.

## `project_folders`

| Column | Type | Rule |
|---|---|---|
| `id` | `BIGINT` | Generated primary key |
| `project_id` | `BIGINT` | Required reference to `projects.id` |
| `parent_id` | `BIGINT` | Optional reference to a folder in the same project. `NULL` places the folder at the project root |
| `name` | `VARCHAR(100)` | Required and nonblank. Duplicate names are allowed, including among siblings |
| `style` | `JSONB` | Optional object for this folder's appearance in the Project Elements panel. `NULL` uses the default appearance |

Folders can be empty or nested. The hierarchy must remain free of cycles. A unique key on `(project_id, id)` lets folders and map elements enforce same-project folder references. Folder styles apply to the individual folder row.

After user confirmation, deleting a folder deletes that folder, all descendant folders, and their elements in one transaction.

## Columns shared by the map element tables

Each element type has its own table and stores the columns below directly. The pair of table type and `id` identifies an element when results from multiple tables are combined.

| Column | Type | Rule |
|---|---|---|
| `id` | `BIGINT` | Generated primary key within the table |
| `project_id` | `BIGINT` | Required reference to `projects.id` |
| `folder_id` | `BIGINT` | Optional reference to a folder in the same project. `NULL` places the element at the project root |
| `name` | `VARCHAR(100)` | Required and nonblank |
| `geometry` | PostGIS `geometry` with SRID 4326 | Required. Uses the GIS type specified for the table and stores coordinates in WGS 84 longitude, latitude order |
| `geometry_type` | `TEXT` | Derived from `geometry`, using the names `Point`, `LineString`, or `Polygon` |
| `style` | `JSONB` | Optional object for this element's appearance. Unspecified values use the defaults |

Use a composite foreign key from `(project_id, folder_id)` to `project_folders (project_id, id)`. All stored geometries must be nonempty, valid, and within the supported map bounds. Each table uses its own identity, with no shared `project_elements` row.

## `project_cameras`

Each row represents a camera placement. Its `geometry` is a `Point`. The user must select a catalog model before placement. Several placements can use the same catalog model.

| Additional column | Type | Rule |
|---|---|---|
| `camera_model_id` | `BIGINT` | Required reference to `camera_model.id` |
| `focal_length_mm` | `NUMERIC(8,3)` | Required. Within the model's supported range. A fixed lens uses its single catalog value |
| `mount_height_m` | `NUMERIC(8,3)` | Required mounting height in metres |
| `bearing_deg` | `NUMERIC(9,6)` | Required horizontal direction in degrees, from 0 inclusive to 360 exclusive |
| `target_distance_m` | `NUMERIC(12,3)` | Required positive target distance in metres |
| `target_height_m` | `NUMERIC(12,3)` | Required nonnegative target height in metres |

Camera aiming is target-based. The app derives tilt from the saved placement inputs and vertical field of view. Camera optics come from the catalog and the selected focal length. Coverage and DORI zones are calculated using the project's thresholds. The optional placement style supports independent icon and color settings.

## `project_markers`

Each row represents a generic marker with a single `Point`. Its optional style supports independent icon and color settings. A marker with default styling appears as the default map pin.

## `project_lines`

Each row represents a single segment. Its `LineString` must have exactly two distinct endpoints.

## `project_paths`

Each row represents connected segments. Its `LineString` must have at least three ordered points. Consecutive points must differ.

## `project_polygons`

Each row represents an area. Its `Polygon` must have a valid closed boundary with at least three distinct corners.

## `project_rectangles`

Each row represents a rectangle. Its `Polygon` has one closed ring with four distinct corners and no holes. The closing coordinate repeats the first corner. The initial design assumes sides aligned to the map axes, so two opposite corners determine the shape. Rotation is an open design decision.

## `project_circles`

Each row represents a circle. Its `Point` stores the center, and the required `radius_m` column (`DOUBLE PRECISION`) stores a finite, positive radius in metres. The app draws the circle boundary from the center and radius.
