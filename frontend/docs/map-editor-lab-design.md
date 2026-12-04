# Map Editor Lab Design

**Status:** Proposed for `/admin/lab/maps`

## Goal

Give CCTV designers a map-first workspace for placing cameras, reviewing coverage, and managing other site elements. Keep the map at a stable size while the designer opens or closes editing panels.

## Workspace layout

| Region | Role |
| --- | --- |
| Top project toolbar | Show the project name and save status. Group Undo and Redo, make Save the primary action, and place Exit at the far right. |
| Map stage | Fill the remaining workspace and show placed elements, the current selection, and the selected camera's coverage preview. |
| Bottom map toolbar | Span the map's width. Keep **Elements** on the left and **Properties** on the right so each selector sits below its panel. Selectors stay visible when their panels are closed. |
| Floating Elements panel | Open above the bottom-left selector. List placed cameras and zones, highlight the selected item, and offer **Add camera**. |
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
      - **`MapToolbar.svelte`** — displays the two selectors and reports panel toggle requests.

Use the project's Tailwind theme tokens for the editor surfaces and controls. The shared panel frame owns its title, close control, and scrolling behavior. The panel contents own their specific labels and form controls.

## State and event flow

`MapEditorLab` owns a single list of elements with stable IDs. Start with cameras and one sample zone. Cameras need a name, position, and direction for the first pass. The editor derives the selected element from its ID and sends the same selection to the map, the Elements panel, and the Properties panel.

| State | Examples | History and saving |
| --- | --- | --- |
| Project data | Placed elements, coordinates, names, and camera direction | Undoable. Save records the current project content as the last saved version. |
| Workspace state | Selected ID, open panels, placement mode, map viewpoint, and temporary coverage visibility | Changes leave project history and save status alone. |

Child components receive values and report user intent to the editor. For example, selecting a marker or a list row sets the same selected ID. A camera direction edit updates the project data once and refreshes the coverage layer. A continuous edit such as dragging the direction slider should become one undo step when committed.

The existing `onMapReady` callback fires after the MapLibre instance is created. `MapStage` should wait for the style to load before adding sources or layers. Update existing source data as project state changes and remove editor-owned listeners when leaving the lab. Panel toggles stay outside the map lifecycle.

## Core interactions

1. **Select an element.** Click a map marker or a row in Elements. Highlight the item in both places and show its fields in Properties. Closing a panel preserves the selection.
2. **Place a camera.** Choose **Add camera**, then choose a point on the map. Placement temporarily clears the floating panels from the map. A successful placement adds and selects the camera, opens Properties, and creates one undo step. Cancel or Escape restores the previous panel view and leaves project data intact.
3. **Edit and review.** Update a camera's name or direction in Properties and reflect the edit on the map. Provide a temporary coverage toggle for reviewing the design.
4. **Save or leave.** Disable Undo or Redo when the corresponding history is empty. Derive the save status from the last saved project content so undoing back to that version clears the unsaved status. Ask before discarding unsaved edits on Exit.

## First lab milestone

Use sample cameras and a sample zone to exercise the entire workflow. Save can record an in-session checkpoint for the first milestone. Production persistence, additional element types, and the accuracy of coverage calculations are later decisions.

The first pass is ready for review when:

- The project toolbar and bottom map toolbar stay distinct, and each selector controls the panel directly above it.
- Opening and closing either panel keeps the existing MapLibre instance, map dimensions, and viewpoint.
- Both panels can open together on desktop. Narrow screens show one panel at a time and retain access to both selectors.
- Map selection, list selection, and Properties stay synchronized.
- Camera placement and a committed property edit can be undone and redone. Panel toggles and map navigation leave history untouched.
- A missing style URL shows the existing setup message, and the admin route still requires admin access.
