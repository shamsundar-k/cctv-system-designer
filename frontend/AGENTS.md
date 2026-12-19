# Frontend agent guide

## Scope and project context

These instructions apply to this frontend and its descendants. Follow more specific nested instructions when present and the user's explicit task requirements. This is the CCTV system designer: a Svelte 5, SvelteKit, TypeScript, Tailwind CSS 4 application with MapLibre maps and server-side PostgreSQL integration. Inspect the relevant implementation before making changes; do not assume a proposed design document describes completed behavior.

## Required workflow: develop features in labs first

- Implement major new feature in the development labs before integrating it into the main application.Confirm with user if the feature needs to be implemented first in development lab. Use `src/routes/admin/lab/<feature>/` for its route and `src/lib/labs/<feature>/` for its components, fixtures, and feature logic.
- Review the existing lab index at `src/routes/admin/lab/+page.svelte`. Add a discoverable entry following its current pattern. The `[slug]` route has a server-side allowlist for placeholder labs; update it only when using that placeholder mechanism. Dedicated feature routes do not need placeholder registration.
- Keep experimental behavior isolated. Do not change production pages, navigation, shared application behavior, global styles, or shared data contracts merely to make a prototype work. Minimal lab index registration is expected. If a feature needs broader changes, explain the dependency and isolate the prototype with fixtures or a lab-local adapter first.
- Use deterministic sample data and in-memory state by default. Clearly label simulated saves and reset behavior. A lab route is not a database sandbox: do not write to live project data or run migrations merely to demonstrate a feature. Use existing server integrations only when the task calls for them and their side effects are understood.
- Preserve existing admin authentication and authorization. Never bypass access controls to make a lab easier to test.
- Keep a working, reviewable lab with a clear test path. Describe what works, what is simulated, and what remains before integration.
- Promote a feature to production only when the user explicitly requests or authorizes integration. A request to build a feature alone means build and validate it in labs first. Existing production bug fixes may be made directly within their requested scope.

## UI design system

Read these sources before adding UI:

- `src/lib/styles/cctv-tokens.css`: canonical semantic color tokens and supported theme variants.
- `src/lib/styles/tailwind-theme.css`: mapping from design tokens into Tailwind utilities.
- `src/app.css`: global foundations and existing reusable visual patterns.
- Nearby lab and admin components: actual spacing, typography, controls, panels, interaction states, and responsive conventions.


Reuse semantic tokens for surfaces, text, borders, selection, focus, actions, and status. For example, use `var(--color-bg-surface)` and `var(--color-text-primary)` or their existing Tailwind mappings. Do not introduce a separate palette or hard-code UI colors where a token exists. Respect the project's green/orange visual language and all supported light/dark variants; inherit the existing theme mechanism rather than adding another theme store or switcher.

Match existing control sizes, density, radii, typography, icon treatment, and hover/disabled/focus states. Prefer component-scoped styles for experiments. Propose genuinely missing tokens explicitly rather than silently changing global theme values. Data-driven colors, such as user-selected camera colors, belong to domain data and should remain distinct from UI theme colors.

Use semantic HTML, labels, visible keyboard focus, accessible names for icon buttons, and keyboard-operable controls. Provide appropriate loading, empty, error, and disabled states. Check narrow layouts and all supported themes. Respect reduced-motion preferences when adding animation.

## Implementation conventions

- Use TypeScript and the existing Svelte 5 conventions: `$props`, `$state`, `$derived`, snippets, and callback props where appropriate. Prefer derived values over effects that merely synchronize state.
- Keep the components modular. Instead of having one large code component, split it into hiearchy of reusable components. 
- Keep state ownership explicit. Children receive values and report user intent; avoid duplicate sources of truth and broad global state for lab-only features.
- Keep route components thin as complexity grows. Separate UI, domain calculations, fixtures, and external-service adapters where useful, without adding speculative abstractions.
- Follow existing imports, naming, and formatting, including the project's `#lib` import alias. Inspect installed APIs before adding dependencies. Do not add frameworks, state libraries, or packages for problems the current stack already solves.
- Keep secrets, database access, and privileged operations in server-only modules and SvelteKit server handlers. Validate server inputs and enforce authorization server-side. Never expose private environment values to the browser or log credentials.
- Do not read or print `.env` secrets. Use `.env.example` and configuration references to understand required variables.

## Maps and CCTV domain behavior

- Preserve offline operation: use configured map styles and locally served assets/data. Do not silently introduce external tile, font, imagery, or API dependencies.
- Initialize browser-only map APIs on the client. Clean up map instances, event listeners, observers, timers, and subscriptions on teardown. Wait for style readiness before adding map sources and layers; update existing sources instead of recreating the map for ordinary UI changes.
- Keep project data separate from transient workspace state. Panel visibility, selection, and map navigation should not dirty saved project data or create undo steps. Group continuous edits into meaningful committed actions.
- Make coordinate systems and units explicit. Distinguish longitude/latitude, projected map coordinates, and local Cartesian meters. Document bearing/tilt conventions and validate ranges. Keep geometry calculations independent of map rendering.
- Label approximate FOV/coverage previews and their assumptions. Do not represent a visual approximation as validated visibility or obstruction analysis.

## Validation and delivery

- Inspect `git status` before editing. Preserve existing user changes; do not reset, revert, or reformat unrelated files. Do not commit or publish unless requested.
- Use the repository's established package manager and scripts. Both npm and pnpm lockfiles currently exist; avoid incidental lockfile churn or switching tools during a feature task.
- For code changes, run the available `check` and `build` scripts when feasible. Report failures and distinguish pre-existing issues from regressions. For documentation-only changes, review paths, instructions, and the diff; an application build is unnecessary.
- Test behavior at the lab route, including the main interaction, failure/empty states, keyboard access, responsive layout, and relevant theme variants. Add focused tests for meaningful domain logic and regressions where the project supports them; do not invent passing test claims.
- Report the changed files, lab URL, verification performed, known limitations, and whether production integration remains pending. If a check cannot run, say why.
