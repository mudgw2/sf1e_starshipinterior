# Application Refactor Audit

Repository: `mudgw2/sf1e_starshipinterior`
Baseline reviewed: `main` at `c1f2173fbdbaa73e58df2d4a51820d5fa8924940`
Working branch: `refactor/application-rebuild-2026-12-21`

## Scope

The application is a PHP entry point and server-side export endpoint, a PHP-rendered configuration UI, JSON-driven Starfinder 1E ship/frame and room definitions, and a native Canvas JavaScript map generator. The intended product remains a 2D starship interior generator with frame selection, mandatory rooms, expansion bays, layout archetypes, multiple decks for large hulls, hull geometry, room/corridor/door rendering, and PNG export for Foundry VTT use.

The audit covers the live source tree, not the archived `backup/controllers.zip` or the comparison-only `reference/SceneGenerator-alternate.php`.

## Confirmed defects and architectural risks

1. **Render exception handler referenced an out-of-scope variable.** `$canvas` was declared inside the `try` block but referenced from `catch`. Any rendering exception therefore caused a second `ReferenceError`, masking the original failure and preventing the intended on-screen error message. Fixed in the first refactor commit by moving the jQuery canvas reference before the `try` block.
2. **The Foundry export endpoint depends on an absent file.** `controllers/SceneGenerator.php` requires `config/paths.php`, but no `config/` directory or `paths.php` exists in the tracked repository. The `export_scene` route therefore cannot run from this repository as checked out.
3. **Scene export writes unvalidated data.** The endpoint accepts POST fields without request-size, image data URI, base64, decoded image, dimensions, or wall-coordinate validation. File writes and JSON encoding results are not checked. It labels decoded image bytes as `.webp` without verifying or converting the actual image format.
4. **Duplicate server-side implementation — resolved.** Removed the unused `models/SceneGenerator.php` copy. The router loads the validated `controllers/SceneGenerator.php` implementation; there is now one active scene-export implementation.
5. **Duplicate routing responsibility.** `index.php` routes `get_frames`, while `ShipController.php` also contains a request-execution hook for the same action. The controller should not execute routing as a side effect of being included.
6. **No automated test suite.** The tracked `test` file is two bytes and there are no meaningful automated tests for room packing, hull geometry, validation, PHP routes, or export behavior.
7. **Room packing has expensive fallback scans.** The packer retries multiple gap sizes and scans vertical candidate positions while testing each candidate against all occupied rectangles. It can also silently return fewer rooms than requested. The hard-coded 60-room exception is not represented as a user-facing capacity rule and conflicts with the Base Ship's unlimited-bay designation.
8. **Layout definitions are only partly data-driven.** `layouts.json` describes three archetypes, but the controller hard-codes a key-to-internal-value mapping and geometry behavior. This makes JSON edits easy to desynchronize from generation logic.
9. **Hull padding repeatedly samples rectangles.** `computeRequiredHullPadding` can perform up to 40 iterations, and each rectangle check samples a 7x7 point grid against the hull polygon. The same hull points are recalculated repeatedly. This needs profiling and a simpler bounded geometry calculation.
10. **The UI uses external CDN dependencies.** Bootstrap, Bootstrap Icons, jQuery, and html2canvas are loaded remotely. html2canvas appears unnecessary for the native Canvas renderer and should be removed if no live feature depends on it. Deployment should not silently depend on third-party CDN availability.
11. **The global border reset is overly broad.** It removes all borders from every descendant and pseudo-element. This achieves a borderless interface but also removes intentional control affordances and can interfere with accessible focus/validation styling. The reset should be replaced with explicit component styling while preserving focus visibility.

## Refactor sequence

### Phase 1 — Stabilize and make failures observable
- Fix exception handling and startup behavior.
- [x] Remove duplicate routing and duplicate server-side implementation.
- Make server export either fully configured and validated or clearly unavailable; do not leave a route that fatals because a required file is absent.
- Add a consistent JSON response/error contract and server-side validation.
- Add test infrastructure for PHP and JavaScript logic.

### Phase 2 — Separate responsibilities
- Keep PHP responsible for page delivery, frame-data delivery, and validated export.
- Separate JavaScript application state, configuration loading/validation, layout construction, room packing, hull geometry, rendering, and UI event handling.
- Define stable data contracts between those modules.
- Make layout archetypes and frame/component definitions authoritative JSON inputs.

### Phase 3 — Correct generation algorithms
- Replace unbounded/repeated placement scans with a bounded deterministic placement strategy.
- Return explicit placement failures; never silently omit rooms.
- Enforce frame capacity and expansion-bay capacity consistently, including Base Ship behavior.
- Rework hull padding/containment to avoid repeated 49-point sampling loops.
- Validate room bounds, overlaps, door placement, corridor connectivity, hull containment, and deck assignment.

### Phase 4 — UI and export
- Preserve all existing controls and features.
- Keep the requested borderless visual style without blanket CSS resets.
- Remove unused dependencies and pin any retained free dependencies locally or to known versions.
- Export PNG at the true map dimensions. Verify the Foundry scene endpoint separately against the current Foundry VTT v14 data contract before claiming scene-import support.

### Phase 5 — Verification
- Run PHP syntax checks and JSON validation.
- Run JavaScript syntax checks and automated unit tests.
- Add representative generation fixtures for all frame sizes, all layout archetypes, and multi-deck frames.
- Record test commands and results in the repository.
- Browser-level verification remains necessary on the user's Apache/PHP deployment; a successful commit alone is not proof of browser correctness.

## Delivery rules

- Work on the refactor branch; do not force-push or rewrite the user's main branch.
- Preserve existing functionality and configuration data unless a change is explicitly justified.
- Commit coherent phases with clear messages.
- Provide the exact PowerShell Git command needed to sync the branch.
- Do not claim browser verification unless it has actually been performed.
