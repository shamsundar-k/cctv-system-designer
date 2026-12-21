# Camera FOV Lab review and implementation plan

**Draft for comments · 21 December 2026 · No implementation approved**

Lab route `/admin/lab/camera-fov`

## Recommended decision

Use **one interactive 3D view with a coverage table** for a single camera. Remove the normal 2D/3D switch and separate plan and profile plots once their useful functions are covered. Keep **Top**, **Side**, **Reset view**, orbit and zoom. Top shows the shape on the ground. Side explains tilt, blind spots and the horizon. The table gives exact readings without relying on perspective.

Keep the ground polygon as a calculation result independent of the viewer. The main project map will need that polygon even after the lab's 2D tab is gone.

**Trade-off** —  Use Three.js with WebGL 2 for the 3D view. If the browser does not support WebGL 2, display a message explaining why the 3D view is unavailable and show only the coverage table. 

## Decisions for review

Edit the proposed choices directly or add a comment in the last column. Check a box when agreed.

| Agreed | Decision | Proposed choice | Comment |
| --- | --- | --- | --- |
                    | [ok ] | Single-camera lab | One 3D scene with Top and Side presets and an integrated table | |
  | [ partial] | WebGL unavailable | Table plus a static footprint outline, with retry | Only table |
| [ ] | Preview radius | Clip the displayed ground area and mark the boundary | |
| [ ] | Zoom | Prefer calibrated data and label intermediate estimates | |
| [ ] | Map display radius | Use an explicit project setting, independent of map zoom | |
| [ ] | First release | Level ground only, with a visible assumptions notice | |

## What the current lab does

```mermaid
flowchart TD
    A{Angle source} -->|Manual| B[Enter horizontal and vertical angles]
    A -->|Model or sample| C[Read lens calibration and focal length]
    C --> D{Fixed lens or endpoint?}
    D -->|Yes| E[Use calibrated angles]
    D -->|No| F[Interpolate effective dimensions for each axis]
    F --> G[Convert dimensions to angles]
    B --> H{Valid optics and installation?}
    E --> H
    G --> H
    H -->|No| I[Pause preview and show input errors]
    H -->|Yes| J[Calculate tilt and apply bearing]
    J --> K[Calculate signed centreline distances]
    J --> L[Cast four corner rays in order]
    L --> M{Each corner hits ground within radius?}
    M -->|No| N[Hide footprint and distance cards on first failure]
    M -->|Yes| O[Join corners and show distance cards]
    K --> O
    N --> P[Show warning and limited preview]
```

For each lens axis, the current zoom model converts endpoint angles to effective dimensions using `S = 2 f tan(angle / 2)`. It interpolates S linearly with focal length f in millimetres, then uses `angle = 2 atan(S / (2 f))`. Equal endpoint angles stay constant. Manual angles bypass this step.

Tilt T is `atan2(height, horizontal target distance)`. A target directly below the mount gives 90°. Bearing runs clockwise from north. Convert degrees to radians before trigonometric operations.

## Proposed lab layout

Keep settings on the left and the scene plus table on the right. On narrow screens, stack the sections. Place a short status line immediately above the table. Keep coordinates in an expandable section below it. Changing the viewing angle or zoom of the **viewer** must never change the camera settings or measured coverage.

### Example coverage table

The reset sample uses 2.8 mm, height 4 m, target 5 m, bearing 25° and radius 35 m. Values below come from the current projection. Widths and area are calculated from its unrounded vertices and are proposed additions.

| Measurement | Sample value | Meaning |
| --- | ---: | --- |
| Ground coverage | Complete | All corners fit inside the selected radius |
| Horizontal × vertical FOV | 100° × 55° | Calibrated sample endpoint |
| Downward tilt | 38.66° | Angle below horizontal |
| Near / aim / far | 1.77 / 5.00 / 20.28 m | Signed positions along the ground centreline |
| Near / far width | 9.25 / 43.69 m | Full widths perpendicular to the bearing |
| Farthest ground point | 29.81 m | Maximum horizontal distance from the mount |
| Display radius | 35.00 m | User-selected drawing boundary |
| Area inside radius | 489.92 m² | Flat-ground area shown in the scene |

For the same sample at **25 m**, show **Clipped**. Keep the true far centreline value of 20.28 m and farthest point of 29.81 m. Recalculate the displayed area from the clipped polygon. Never present 25 m as the camera's optical range. Mark full widths as such, or hide unavailable values. Keep the table visible during warnings and clear stale values on invalid input.

## Proposed calculation flow

```mermaid
flowchart TD
    A[Manual angles or lens calibration] --> B{Inputs valid?}
    B -->|No| C[Clear old results and identify invalid fields]
    B -->|Yes| D[Resolve angles and record their source]
    D --> E[Compute tilt and camera axes in local metres]
    E --> F[Calculate centreline hits and finite corner distances]
    E --> G[Intersect the four viewing planes with level ground]
    G --> H[Clip a radius boundary against the viewing planes]
    H --> I{Positive ground area inside radius?}
    I -->|No| J[Report no area within radius]
    I -->|Yes| K[Compute polygon and displayed area]
    F --> L[Combine measurements and coverage status]
    J --> L
    K --> L
    L --> M[Lab scene and independent results table]
    L -. After lab approval .-> N[Convert local polygon to map coordinates]
    N --> O[Draw coverage for each placed camera]
```

## Work plan for the six findings

### 1. Fix the radius comparison

The confirmed defect is a strict floating-point comparison at the boundary. With height 3 m, target 0 m, horizontal FOV 90°, vertical FOV 106.26020470831196° and radius 5 m, bearing 0° passes and 11° fails. The theoretical offsets are 3 m and 4 m, so the radius is exactly 5 m at every bearing.

- [ ] Compare unrounded metre values using a documented tolerance, initially `max(1e-9 m, radius × 1e-12)`. Keep angular tolerances separate. Round only for display.
- [ ] Test all integer bearings from 0° through 360°. Verify that a radius 0.001 m smaller clips and a radius 0.001 m larger fits.

### 2. Preserve partial ground coverage

The current all-or-nothing behaviour is intentional and covered by tests. Changing it requires new acceptance criteria.

- [ ] Treat the preview limit as a horizontal radius around the mount. Keep the physical footprint and the displayed portion separate.
- [ ] For a complete footprint, retain the four exact vertices. For partial coverage, approximate the radius circle with a regular polygon and clip it against all four viewing planes at ground height. Choose enough segments for a maximum radial error of 1 cm. Avoid simply shortening corner rays, which misses intersections along edges.
- [ ] Remove duplicate vertices, reject zero-area results and calculate area in square metres before map conversion. Support any vertex count in the ground mesh and coordinate table. Distinguish original corners from generated boundary points.
- [ ] Draw the radius boundary with a dashed line and label it. Keep the optical rays distinct from the clipped ground patch. Verify complete, partial, tangent and entirely outside cases, including a footprint crossing the circle with no corners inside.

### 3. Handle the horizon without losing valid ground

- [ ] Use the same ground clipping method even when upper rays never hit the ground. For a ground point relative to the camera, calculate forward depth, right offset and up offset. Require positive depth, absolute right offset ≤ depth × tan(H/2), and absolute up offset ≤ depth × tan(V/2). H and V are the horizontal and vertical angles.
- [ ] Report the horizon separately from clipping. When the upper ray is horizontal or above, show **No finite far edge**. For a nearly horizontal downward ray, flag numerical uncertainty and avoid presenting an unstable distance as a reliable measurement.
- [ ] Test height 4 m, target 4 m and V = 90° at a 35 m radius. Expect tilt 45°, no finite far edge and a visible ground patch. Test both sides of the horizon and a target directly below the camera.

### 4. Make zoom accuracy clear

- [ ] Preserve manual inputs, fixed-lens values and manufacturer endpoints. Where measured intermediate focal lengths exist, use those points and interpolate only between neighbouring samples. Keep the current endpoint model as a labelled estimate otherwise.
- [ ] Display the angle source in the table. For missing or inconsistent calibration, explain the issue and offer manual angles. Do not silently substitute a sample lens.
- [ ] Test both axes at endpoints and intermediate focal lengths against available manufacturer data. Record discrepancies in degrees. If no independent measurements exist, mark accuracy unverified. Defer any catalogue schema change until review.

### 5. Separate centreline distances from radial reach

- [ ] Calculate near and far positions using `h / tan(T + V/2)` and `h / tan(T - V/2)` for positive downward angles. At 90° return zero. Label negative positions as behind the mount. If the mount lies inside coverage, its nearest covered distance is zero.
- [ ] Compute maximum radial reach from the original finite corners using `hypot(east, north)`. Show unbounded reach for horizon coverage on an ideal level plane. Keep the area inside the display radius separately labelled.
- [ ] Confirm the sample values above at 35 m and 25 m. Rotating the bearing must preserve widths, radial reach and area within the stated numerical and polygon approximation tolerances.

### 6. State terrain and obstruction limits

- [ ] Show “Estimated coverage on level ground. Terrain, walls and other obstructions are excluded.” in the lab and map details. Avoid implying that every point inside the footprint is visible or suitable for identification.
- [ ] Treat obstruction modelling as a later project. First confirm available ground elevations, camera mounting reference and obstacle heights. Then test line of sight against known walls, slopes and clear paths. Retain the level-ground model when those data are absent and identify the active model.

## Delivery order and approval gates

1. **Lab geometry** — Save the current sample as a regression case. Add boundary and horizon tests. Replace tests that require hiding partial coverage only after the behaviour is agreed.
2. **Lab viewer** — Build the table and variable-size ground mesh. Verify Top, Side, orbit, keyboard controls, responsive layout, themes, WebGL failure and recovery. Remove the separate 2D tab and obsolete plot code only after these checks pass.
3. **Lab sign-off** — Review complete, clipped, horizon, outside-radius and invalid cases at `/admin/lab/camera-fov`. Run the focused geometry tests, frontend checks and build. Record agreement below before changing the main application.
4. **Main map after approval** — Reuse the tested calculation in a renderer-independent module. Confirm how placed cameras supply position, model or manual angles, focal length, bearing, height and target distance. Keep these inputs independent of the map viewport.
5. **Map verification** — Convert each local east/north vertex from the camera location to longitude/latitude using a suitable geographic conversion. Close the GeoJSON ring, preserve camera IDs and render a MapLibre fill and outline. Update affected features on placement, movement, rotation, zoom-lens changes and deletion. Check north/east bearings, multiple cameras, map zoom independence and agreement with the lab in local metres. Do not derive area from screen pixels.

### Source references

- [Lens calculations](../frontend/src/lib/cameras/optics.ts)
- [Lab controls and results](../frontend/src/lib/labs/camera-fov/CameraFovLab.svelte)
- [Tilt and side geometry](../frontend/src/lib/labs/camera-fov/geometry.ts) and [corner projection](../frontend/src/lib/labs/camera-fov/camera-fov.ts)
- [3D controls and WebGL fallback](../frontend/src/lib/labs/camera-fov/FovScene.svelte) and [scene geometry](../frontend/src/lib/labs/camera-fov/fov-scene.ts)
- [Existing geometry tests](../frontend/src/lib/labs/camera-fov/geometry.test.ts) and [map workspace for later review](../frontend/src/lib/maps/MapWorkspaceStage.svelte)

## Review notes

**Changes requested**

- 

**Lab sign-off and remaining issues**

- [ ] Lab behaviour approved for map integration.
- [ ] Main application work authorised separately.
