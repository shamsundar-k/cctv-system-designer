# Public Camera Catalog and 3D FOV Simulator

**Status:** Proposed for implementation. Homepage design direction selected on 24 December 2026.

## Goal

Make CCTV Designer useful immediately to visiting engineers, consultants and installers. Guests can browse camera specifications and simulate single-camera field of view without registration. Registered users can create and manage complete CCTV design projects. The homepage should communicate both opportunities clearly.

The primary audience uses desktop and laptop computers. Prioritise wide desktop layouts, readable engineering information and efficient navigation. A dedicated mobile experience is outside the feature scope.

## Selected homepage design

![Selected homepage mockup — Plan better CCTV systems](public-tools-homepage-mockup.png)

The selected third concept uses the existing forest green, orange and cream identity, a split hero with a prominent FOV visual, and three feature cards. The mockup is a visual design reference. Its illustrative technical measurements, model details and feature claims require verification against the application before publication.

### Homepage structure

| Region | Content and behaviour |
| --- | --- |
| Header | CCTV Designer aperture mark, Camera Catalog, 3D FOV Simulator, Log in, Register, and existing theme controls. Signed-in visitors have appropriate workspace and account controls. |
| Hero | “Plan better CCTV systems.” with “Explore cameras and visualise surveillance coverage.” Primary action launches the simulator, secondary action opens the camera catalog. |
| Guest access message | “No registration required” for the catalog and simulator. Explain that an account is required to create and manage projects. |
| Hero visual | Use a verified screenshot or composite of the actual 3D simulator, including its camera view and coverage footprint. |
| Camera Catalog card | Camera imagery, specifications and a Browse Cameras action. |
| 3D FOV Simulator card | Actual simulator preview and a Launch Simulator action. |
| Project Workspace card | Actual map-based project design screenshot and account-aware action to access the workspace or register. |

Use existing semantic tokens, typography, brand mark and theme mechanism. Verify desktop layouts at representative laptop and larger monitor widths, including both green-light and gold-light themes. Preserve keyboard access and visible focus. Use concise copy and avoid claiming capabilities that have yet to be implemented.

## Access model

| Capability | Guest | Registered user | Admin |
| --- | --- | --- | --- |
| Active camera catalog, details and photos | Yes | Yes | Yes |
| 3D FOV, camera view and estimated DORI | Yes | Yes | Yes |
| Sample lens, manual angles and scene editing | Yes | Yes | Yes |
| Projects and project design | Login required | Existing project permissions | Existing project permissions |
| Camera and make administration | No | No | Yes |
| Development labs and user administration | No | No | Yes |

Guest simulation state stays in the browser. Preserve the current reset behavior and existing camera-view preferences. Anonymous accounts, database-backed guest simulations and project persistence are outside this phase.

## Proposed routes

| Existing route | Proposed public route | Behaviour |
| --- | --- | --- |
| `/` | `/` | Redesigned homepage |
| `/dashboard/camera-catalog` | `/camera-catalog` | Public read-only list with make filter and search |
| `/dashboard/camera-catalog/[id]` | `/camera-catalog/[id]` | Public active model details |
| `/admin/lab/camera-fov` | `/tools/3d-fov` | Public production simulator with its own navigation |
| `/camera-model-photos/[id]` | `/camera-model-photos/[id]` | Public photos of active models from active makes, with existing admin access for inactive records |
| `/dashboard/projects/...` | Existing routes | Authenticated project workspace |
| `/admin/...` | Existing routes | Administrator-only management and lab routes |

Keep the admin FOV lab for development and review. Redirect legacy dashboard catalog URLs to the new public routes, preserving model identifiers and supported search parameters. Update dashboard navigation to the canonical public catalog. Public pages should provide a clear way back to the homepage and between the two tools.

## Implementation design

### Catalog and backend

- Reuse the existing `CameraCatalog` and `CameraDetailsPage` components and server helpers in `src/lib/server/camera-catalog.ts`.
- Public loaders must call the non-management query path, which already filters active models and makes. Preserve parameterised SQL and existing filter validation. Reject missing or inactive records with a 404.
- Move the public routes outside the authenticated dashboard layout. Keep `requireUser` on private workspace routes and `requireAdmin` on management operations. Preserve the `/admin` guard in `src/hooks.server.ts`.
- Adapt the photo handler so public visitors receive only photos belonging to active models and makes. Preserve administrator access to inactive photos, identifier validation, content type and file path checks. Keep role-dependent or private responses out of shared caches.
- Extract the existing FOV lens specification query into a reusable server-only read function. Include only active, usable models, resolution and optical calibration data. Return existing sample/manual fallback state on catalog failure.
- No database schema migration is anticipated. Review public fields and imagery before release.

### 3D FOV promotion

- Reuse the established `src/lib/labs/camera-fov` geometry, optics, DORI, scene, editor and camera view implementation. Create a shared production-ready component boundary where needed so the lab and public route use the same calculations.
- Replace lab-specific branding and navigation in the public experience. Keep fullscreen, reset, sample lens, manual angles, catalog lens selection, focal-length adjustment, scene models, measurement and camera-view interactions.
- Retain clear wording that coverage and DORI are estimates on level ground. Preserve existing treatment of walls in the camera preview and distinguish geometric DORI estimates from obstruction, lighting and image-quality analysis.
- Verify browser WebGL failure handling and preserve the sample/manual mode when catalog data is unavailable. Keep all scene updates client-side and dispose of rendering resources on navigation.

### Catalog-to-simulator workflow

Add a “Simulate in 3D” action to eligible camera detail pages. Use a shareable URL such as `/tools/3d-fov?camera=<id>` to preselect the active camera. Validate the identifier and usable lens specification on the server or against the public lens data. Show a meaningful fallback when the selected model is missing, inactive or lacks usable optics. Preserve the ability to launch the simulator directly with its sample lens.

### Performance and operational readiness

- FOV geometry, scene rendering and interactive changes run in the visitor's browser. Server load comes primarily from catalog reads, initial lens lists and camera photos.
- Keep heavy simulator assets on the tool route. The homepage should load only lightweight static preview imagery.
- Evaluate short-lived caching for guest catalog and lens data, and safe photo caching with freshness or invalidation for deactivated models. Ensure account-specific HTML and administrative photo responses remain private. Never cache a privileged response under a public key.
- Review request volume, database query times, image transfer sizes and connection usage during validation. Add bounded query results/pagination and proportionate public rate limiting if the observed data volume or traffic warrants them.
- Maintain the existing offline-friendly, locally served assets and map configuration.

## Delivery sequence

1. **Lab validation.** The existing FOV lab is the starting point. Confirm whether the homepage/public navigation redesign needs a separate development lab before changing production pages, following the frontend agent guide. A lab prototype uses deterministic fixtures and retains administrator access.
2. **Public catalog.** Establish canonical routes, guest-safe photos and links, with read-only visibility verified for guests and signed-in users.
3. **Public simulator.** Promote the validated FOV functionality into the public route, using shared components and browser-local simulation state.
4. **Tool integration.** Add camera-detail simulation links and consistent public navigation, including legacy catalog redirects.
5. **Homepage.** Implement the selected mockup using actual application visuals, both supported themes and account-aware calls to action.
6. **Release verification.** Complete access-control, functionality, desktop layout and performance checks before exposing the public routes. Production integration follows explicit user authorisation.

## Acceptance criteria

- [ ] A first-time visitor can open the catalog, filter by make, search, view specifications and view active-model photos without a login redirect.
- [ ] Direct requests for an inactive model, a model from an inactive make or its photo return the expected public 404. Admin photo and management access still works.
- [ ] A guest can launch the simulator, use sample/manual settings, select a real camera, adjust its lens and installation settings, interact with the scene and inspect camera view and DORI estimates.
- [ ] Catalog selection opens the simulator with the expected usable camera. Missing or unusable selections and catalog failure provide clear fallbacks.
- [ ] FOV control changes and scene edits require no database writes or repeated server requests.
- [ ] Reload/reset behaviour is clear, and browser sessions do not create project records.
- [ ] The homepage follows the selected layout, explicitly offers guest tools and provides a clear account entry point for projects.
- [ ] Public pages are usable on representative desktop/laptop resolutions with both supported themes and keyboard navigation.
- [ ] Existing project routes require login and enforce existing ownership/role permissions. Admin routes reject unauthorised users.
- [ ] Legacy catalog URLs resolve correctly with relevant filters retained; public pages have appropriate titles and descriptions.
- [ ] Existing FOV domain tests pass, focused guest-access regressions are covered where supported, and the repository's `check` and `build` scripts pass or pre-existing failures are documented.

## Implementation references

- [Current homepage](../src/routes/+page.svelte)
- [Dashboard catalog](../src/routes/dashboard/camera-catalog)
- [Catalog server queries](../src/lib/server/camera-catalog.ts)
- [Camera photo handler](../src/routes/camera-model-photos/[id]/+server.ts)
- [FOV lab route](../src/routes/admin/lab/camera-fov)
- [FOV components and geometry](../src/lib/labs/camera-fov)
- [Authentication hook](../src/hooks.server.ts)
- [Dashboard authorization](../src/routes/dashboard/+layout.server.ts)
- [Design tokens](../src/lib/styles/cctv-tokens.css)
