# Camera FOV Lab camera preview checklist

This historical checklist covers the original FOV lab, now promoted to `/tools/3d-fov`. The 3D scene remains the primary workspace. The floating window shows a simulated image from the installed camera.

## Review process

Implement one numbered item unless a group is requested, verify the result and show it for review. Pause for feedback. Check the box only after acceptance, then move to the next item.

Steps 01–06, 08–17, 19, 20, 22, 24–28, 31–33 and 36 are approved. Steps 07, 18, 21, 23, 29, 30, 34 and 35 were removed.

## A. Workspace

- [x] **01. Remove the corner offsets table.** Verify that all other readings and the 3D footprint remain unchanged.
- [x] **02. Use the full available width.** On a wide screen the FOV lab extends beyond the current 1180 px limit with small margins. Other admin pages retain their layout.
- [x] **03. Compact the coverage readings.** Show near and far distances, near and far widths and camera tilt in a strip that wraps on narrow screens. Keep horizontal and vertical FOV in settings.
- [x] **04. Fit the 3D canvas to the available height.** On desktop keep controls and measurements accessible as the viewport changes. Allow scrolling on small screens.
- [x] **05. Collapse and restore floating camera settings.** The desktop panel overlays the upper left of the scene. Toggling it preserves the canvas size, settings and viewpoint. Below 1000 px it sits above the scene.

## B. Manual placement

- [x] **06. Place a person manually.** Start empty. Choose Add person and select a ground point by click, tap or arrow keys and Enter. Escape cancels. Each 1.7 m person faces the mount and stays at the chosen point when camera settings change.

## C. Simulated Camera View

- [x] **08. Show a live floating preview.** Open in the upper right of the 3D canvas at about 35% of its width. Render the same scene from the installed camera using its bearing, tilt and both FOV angles. Hide the camera body and engineering guides. Verify manually placed figures, edge clipping and correct image proportions. Changing optics updates the image. Orbiting the designer view leaves it unchanged. Invalid settings clear stale imagery.
- [x] **09. Collapse and restore the preview.** Keep the title bar visible and restore the current image without resetting the scene.
- [x] **10. Move the window.** Drag by the title bar within the canvas without orbiting the scene.
- [x] **11. Resize the window.** Preserve image proportions and keep the window reachable on smaller screens.
- [x] **12. Maximize and restore.** Fill the 3D workspace, then return to the previous window size and position.
- [x] **13. Close and reopen.** Restore the window through the Camera View toolbar button.
- [x] **14. Remember window placement for the session.** Reload and verify the restored window fits the current viewport.

## D. Scene editing

- [x] **15. Select a person.** Select a person in Scene models, click a figure or press P to cycle. Check the selection ring and collapse the panel without losing the selection. Empty ground or Escape clears the selection.
- [x] **16. Move a person.** Drag the figure or choose Move in Scene models and pick a new ground point. Escape cancels. Drag empty ground to orbit.
- [x] **17. Use a fixed person height of 1.7 m.** Each person stands 1.7 m tall in both views. Place and move people directly on the ground.
- [x] **19. Remove one person.** Use Delete on the keyboard or in Scene models. Other people stay in place.
- [x] **20. Clear scene objects.** Return to an empty scene while retaining camera settings.
- [x] **22. Add a wall.** Verify that it obscures objects behind it in the preview.
- [x] **24. Edit object dimensions.** Select a wall in Scene models and edit its length, height or thickness in metres. Verify that its base stays on the ground and that changing its height changes what it hides in the camera view.

## E. Camera analysis and aiming

- [x] **25. Use the camera model’s recording resolution.** Select a camera model and verify that its catalog resolution drives DORI estimates while the camera preview framing stays fixed.
- [x] **26. Toggle distance markings in the camera image.** Use the ruler button in Camera view to show horizontal ground distances from the mount. Verify the labels stay within the image when the window is resized.
- [x] **27. Toggle a centre crosshair in the camera image.** Use the crosshair button in Camera view to show the optical centre. Verify it stays centred as the window is resized and can be toggled independently of the distance markers.
- [x] **28. Show selected subject bounds.** Select a person and check the outline in the 2D camera preview. Verify that it follows the selection, clips to the image edges, and disappears when the person is outside the frame.
- [x] **31. Report local pixel density.** Hover over or tap a ground point inside the 3D footprint. Confirm that Measure distance shows pixels per metre from the camera model’s recording width and shows distance alone outside coverage.
- [x] **32. Show configurable DORI zones.** Verify the colour bands in the 3D ground footprint and the estimated distances in the existing single-row readings strip.
- [x] **33. Show the near blind area.** Check that the dashed 3D ground strip joins the mount line to the near edge of the footprint and disappears when the camera covers the ground at the mount.
- [x] **36. Frame a target height at a distance.** Let the user enter target distance and height. Aim automatically so the top centre ray passes through that height. A target height of 0 m keeps the ground-target behaviour. Show the ray continuing past the target as a dotted guide without zooming out to fit it, and show sky in the 2D preview when the framing includes it.

## Future ideas for separate review

Walk tests, preset environments, detailed models, lighting, lens distortion, low-light simulation and report exports can each be broken into individual review steps later.
