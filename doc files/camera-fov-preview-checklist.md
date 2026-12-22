# Camera FOV Lab camera preview checklist

Scope is limited to `/admin/lab/camera-fov`. The 3D scene remains the primary workspace. The floating window shows a simulated image from the installed camera.

## Review process

Implement one numbered item unless a group is requested, verify the result and show it for review. Pause for feedback. Check the box only after acceptance, then move to the next item.

Steps 01–06 are reviewed and accepted. Step 07 was removed. Steps 15, 16 and 19 are implemented together and awaiting review in the 3D view. Check camera-view clipping and selection when step 08 is available.

## A. Workspace

- [x] **01. Remove the corner offsets table.** Verify that all other readings and the 3D footprint remain unchanged.
- [x] **02. Use the full available width.** On a wide screen the FOV lab extends beyond the current 1180 px limit with small margins. Other admin pages retain their layout.
- [x] **03. Compact the coverage readings.** Show near and far distances, near and far widths and camera tilt in a strip that wraps on narrow screens. Keep horizontal and vertical FOV in settings.
- [x] **04. Fit the 3D canvas to the available height.** On desktop keep controls and measurements accessible as the viewport changes. Allow scrolling on small screens.
- [x] **05. Collapse and restore floating camera settings.** The desktop panel overlays the upper left of the scene. Toggling it preserves the canvas size, settings and viewpoint. Below 1000 px it sits above the scene.

## B. Manual placement

- [x] **06. Place a person manually.** Start empty. Choose Add person and select a ground point by click, tap or arrow keys and Enter. Escape cancels. Each 1.7 m person faces the mount and stays at the chosen point when camera settings change.

## C. Simulated Camera View

- [ ] **08. Show a live floating preview.** Open in the upper right of the 3D canvas at about 35% of its width. Render the same scene from the installed camera using its bearing, tilt and both FOV angles. Hide the camera body and engineering guides. Verify manually placed figures, edge clipping and correct image proportions. Changing optics updates the image. Orbiting the designer view leaves it unchanged. Invalid settings clear stale imagery.
- [ ] **09. Collapse and restore the preview.** Keep the title bar visible and restore the current image without resetting the scene.
- [ ] **10. Move the window.** Drag by the title bar within the canvas without orbiting the scene. 
- [ ] **11. Resize the window.** Preserve image proportions and keep the window reachable on smaller screens.
- [ ] **12. Maximize and restore.** Fill the 3D workspace, then return to the previous window size and position.
- [ ] **13. Close and reopen.** Restore the window through the Camera View toolbar button.
- [ ] **14. Remember window placement for the session.** Reload and verify the restored window fits the current viewport.

## D. Scene editing

- [ ] **15. Select a person.** Select a person in Scene models, click a figure or press P to cycle. Check the selection ring and collapse the panel without losing the selection. Empty ground or Escape clears the selection.
- [ ] **16. Move a person.** Drag the figure or choose Move in Scene models and pick a new ground point. Escape cancels. Drag empty ground to orbit.
- [ ] **17. Edit person height.** Update both views while keeping feet anchored.
- [ ] **18. Enter object coordinates.** Verify precise ground placement against the measurement tool.
- [ ] **19. Remove one person.** Use Delete on the keyboard or in Scene models. Other people stay in place.
- [ ] **20. Clear scene objects.** Return to an empty scene while retaining camera settings.
- [ ] **21. Add a vehicle.** Verify scale and perspective in both views.
- [ ] **22. Add a wall.** Verify that it obscures objects behind it in the preview.
- [ ] **23. Add a pole.** Verify vertical scale against a standing person.
- [ ] **24. Edit object dimensions.** Confirm changes to scale and occlusion in both views.

## E. Camera analysis and aiming

- [ ] **25. Set output resolution.** Show source dimensions and aspect ratio independently of the floating window size. Flag incompatible optics and aspect ratios.
- [ ] **26. Toggle distance markings.** The default camera image remains clean.
- [ ] **27. Toggle a centre crosshair.** Verify alignment with the optical axis.
- [ ] **28. Show selected subject bounds.** Clip the outline at the image edges.
- [ ] **29. Report projected subject height.** Source pixel counts remain stable when the preview window is resized.
- [ ] **30. Report subject visibility.** Distinguish full, partial and out-of-frame subjects, including head visibility.
- [ ] **31. Report local pixel density.** Verify pixels per metre against a known reference width.
- [ ] **32. Show configurable DORI zones.** Check the displayed boundaries against the selected density thresholds.
- [ ] **33. Show the near blind area.** Verify its boundary against the near ground edge.
- [ ] **34. Add manual tilt.** Recalculate ground coverage and handle views that include the horizon.
- [ ] **35. Aim at a selected point.** Centre the specified position and height in the image.
- [ ] **36. Fit a standing person.** Verify head and feet fit or explain why the selected optics cannot fit them.

## Future ideas for separate review

Walk tests, preset environments, detailed models, lighting, lens distortion, low-light simulation and report exports can each be broken into individual review steps later.
