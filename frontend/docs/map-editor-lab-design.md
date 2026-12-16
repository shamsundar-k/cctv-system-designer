# Map Editor Lab Design

**Status:** Proposed for `/admin/lab/maps`

## Goal

Give CCTV designers a map-first workspace for placing cameras, reviewing coverage, and managing other site elements. Keep the map at a stable size while the designer opens or closes editing panels.

## Workspace layout

| Region | Role |
| --- | --- |
| Top project toolbar | Show the project name and save status. Make Save the primary action and place Exit at the far right. |
| Map stage | Fill the remaining workspace and show placed elements, the current selection, and the selected camera's coverage preview. |
| Floating map toolbar | The dock near the bottom of the map has Select, Place camera, Draw, and Measure. Draw opens a palette with labelled buttons for Line, Polyline, Polygon, and Circle. |
| Project elements panel | Overlay the left side of the map. By type groups cameras, lines, polygons, and measurements. Folders uses the same elements in a project-defined hierarchy. Both views support search and type filters. |
| Floating Properties panel | Open above the bottom-right selector. Show the selected item's editable fields, or a short empty state when nothing is selected. |

The panels and bottom toolbar sit over the same map container. Toggling a panel leaves the map size, zoom, and position intact. On wider screens, both panels can be open. On narrower screens, the same selectors switch between one bottom sheet at a time. Opening Properties after a map selection brings that sheet forward on narrow screens.

## Svelte component hierarchy

Keep lab-specific components under `src/lib/labs/maps`. The route remains the entry point and passes the configured `PUBLIC_MAP_STYLE_URL` to the editor. It retains the existing admin layout and shows the current setup message when the style URL is missing.

- **`src/routes/admin/lab/maps/+page.svelte`** — route entry, page metadata, and style configuration.
  - **`MapEditorLab.svelte`** — editor shell and owner of project and interaction state.
    - **`ProjectToolbar.svelte`** — displays status and emits project actions.
    - **`MapStage.svelte`** — sizes the map, positions the overlays, owns the editor-specific MapLibre layers, and translates map clicks into selection or placement intents.
      - **`Map.svelte`** — existing reusable component. Retains browser-only MapLibre initialization, worker setup, stylesheet import, and instance cleanup.
      - **`FloatingPanel.svelte` with `ElementsPanel.svelte`** — shared panel frame and element-list content.
      - **`FloatingPanel.svelte` with `PropertiesPanel.svelte`** — shared panel frame and fields for the selected element type.
      - **`MapToolbar.svelte`** — displays the panel selectors and the map tool controls.

Use the project's Tailwind theme tokens for the editor surfaces and controls. The shared panel frame owns its title, close control, and scrolling behavior. The panel contents own their specific labels and form controls.

## State and event flow

`MapEditorLab` derives an inventory of placed geometry and completed measurements with stable IDs. Elements belong to one folder or to the project root. Searching or filtering the inventory leaves the map visible. The editor derives the selected element from its ID and sends the same selection to the map, Project elements, and Properties.

| State | Examples | Saving |
| --- | --- | --- |
| Project data | Placed elements, coordinates, names, and camera direction | Save records the current project content as the last saved version. |
| Workspace state | Selected ID, open panels, placement mode, map viewpoint, and temporary coverage visibility | Changes leave the save status alone. |

Child components receive values and report user intent to the editor. Selecting a marker or a list row sets the same selected ID. Dragging the direction slider previews coverage, and committing the edit updates the project data.

The existing `onMapReady` callback fires after the MapLibre instance is created. `MapStage` should wait for the style to load before adding sources or layers. Update existing source data as project state changes and remove editor-owned listeners when leaving the lab. Panel toggles stay outside the map lifecycle.

## Core interactions

1. **Inspect and organize elements.** Select a row to highlight it on the map. Right-click or open its action button for Properties, Zoom to, Move to folder, and Delete. Removing a folder moves its contents to its parent.
2. **Place or draw.** Start from the floating dock. New items go to the project root unless the designer explicitly picks a destination folder. Click to place a camera. For shapes, use Draw and follow the selected tool's instructions. Terra Draw previews the shape and commits it to the inventory on completion. Circles are stored as polygon boundaries in the lab. Use Measure for distance and path measurements.
3. **Edit and review.** Update a camera's name or direction in Properties. Use the coverage toggle when reviewing the design. Select a polygon to show its corner handles. Drag a handle to reshape the polygon or drag inside its boundary to move the whole shape. Release to apply the edit, or press Escape while dragging to cancel.
4. **Save or leave.** Derive the save status by comparing current project content with the last saved version. Ask before discarding unsaved edits on Exit.

## First lab milestone

Use sample cameras and a sample zone to exercise the entire workflow. Save can record an in-session checkpoint for the first milestone. Production persistence, additional element types, and the accuracy of coverage calculations are later decisions.

The first pass is ready for review when:

- The project toolbar and floating map dock stay distinct. Measure opens the drawing modes, and finished geometry appears in the inventory.
- Opening and closing either panel keeps the existing MapLibre instance, map dimensions, and viewpoint.
- Both panels can open together on desktop. Narrow screens show one panel at a time and retain access to both selectors.
- Map selection, list selection, and Properties stay synchronized.
- Camera placement and committed property edits update the save status. Panel toggles and map navigation leave it alone.
- A missing style URL shows the existing setup message, and the admin route still requires admin access.
