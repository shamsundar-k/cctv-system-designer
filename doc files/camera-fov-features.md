# Camera FOV Lab

The single-camera Field of View lab is available to administrators at `/admin/lab/camera-fov`. It is a planning simulation on level ground. The main project map has separate behaviour and does not use this lab’s scene.

## What the lab does

- **Camera settings.** Select an active catalog camera, use the sample lens, or enter manual FOV angles. Catalog cameras supply horizontal and vertical lens calibration and recording resolution. Zoom uses the catalog endpoints and estimates the angles between them. Recording resolution is automatic.
- **Automatic aiming.** Enter installation height, bearing, target distance and target height. The top centre ray passes through the chosen target height. A height of 0 m aims that ray at the ground. A short dotted guide shows an elevated ray continuing past the target. Ground coverage and DORI estimates stop at the planning distance, and the 2D preview can show sky beyond the ground grid.
- **3D workspace.** Orbit, switch to Top, zoom and reset the designer’s view. Collapsible Camera settings and Scene models panels share the workspace. The ground grid, near blind area, measurement tool and compact readings row explain the footprint.
- **2D Camera view.** The floating window shows a live projection from the installed camera. It can be moved, resized, collapsed, maximized or closed, and its placement persists for the browser session. Focal-length changes fit the new image proportions inside the same window. Optional distance markers and a centre crosshair start off. Selecting a person shows an outline clipped to the image edges.
- **Scene objects.** The scene starts empty. Use **Add objects** to place a fixed 1.7 m person or draw a wall between two ground points. Use **Scene models** to select, move or delete objects, edit wall dimensions, or clear the scene. Walls obscure people in the camera preview. The person outline represents framing and can still appear behind a wall.
- **Pixel density and DORI.** Measure distance adds estimated horizontal pixels per metre inside the footprint when recording width is known. Configurable DORI bands appear on the 3D ground, with matching readings in the existing distance row. Hover, focus or tap a reading to highlight its band. These are geometric estimates and do not account for walls, lighting or image quality.

## Where to work

- [Lab route and catalog loading](../frontend/src/routes/admin/lab/camera-fov) and [lab components and tests](../frontend/src/lib/labs/camera-fov)
- [Ground geometry and automatic aiming](../frontend/src/lib/labs/camera-fov/geometry.ts), [installed-camera projection](../frontend/src/lib/labs/camera-fov/camera-view.ts) and [pixel density and DORI](../frontend/src/lib/labs/camera-fov/dori.ts)
- [Lens calibration and interpolation](../frontend/src/lib/cameras/optics.ts)

Keep the designer’s orbit camera separate from the installed camera. Coordinates are local metres with east on X, north on Y and up on Z. Bearing runs clockwise from north. Run the focused tests from `frontend` with `node --experimental-strip-types --test src/lib/labs/camera-fov/*.test.ts`.
