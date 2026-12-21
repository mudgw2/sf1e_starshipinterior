# Starfinder 1e Starship Interior Generator — updated source

This package preserves the supplied PHP/JavaScript application and applies Bootstrap-first page layout, viewport-aware card sizing, and hull-mount placement improvements.

## Changes in this update

- Corrected polygon parsing for implicit SVG line segments, so hull boundary intersections use every vertex in the actual rendered silhouette. Exterior airlocks now align to the hull edge, and red exterior weapon hardpoints are positioned against the actual hull edge rather than fixed normalized coordinates that could leave them floating off-hull.
- Reworked the full page structure around Bootstrap 5's responsive grid and flex utilities: the configuration column and map column stack on smaller screens and sit side-by-side on wide screens.
- Kept the map viewport responsive to viewport height with a practical minimum and maximum instead of letting it expand to the entire generated map height. Large maps scroll inside the map viewport; PNG export continues to use the full rendered map dimensions.
- Made the Expansion Bay Systems list fill only the remaining height of its configuration card on desktop, with its own scrollbar. At tablet/mobile widths it uses a bounded, usable list height instead of stretching to the full viewport.
- Kept the map toolbar wrapping on narrower screens and limited custom CSS to theme styling and map-specific viewport behavior.

- Added a **Regenerate Layout** button. It creates a new layout seed and re-packs rooms, while ordinary redraws and browser resizes keep the same arrangement.
- Made room placement variation deterministic per seed, while retaining existing bounds and overlap checks.
- Fixed asynchronous JSON loading so a failed optional `layouts.json` request does not prevent the controller's controls from initializing.
- Added error handling and cleanup around PNG downloads.
- Changed the initial selected frame to **Explorer** so the default ship name and initial frame are consistent.
- Kept the existing native Canvas renderer and did not add a new JavaScript dependency.

## Deployment layout

Copy the files into the corresponding directories of the existing application. Back up the live directory first. The source files supplied in this conversation did not include `config/paths.php`; the current `controllers/SceneGenerator.php` still expects that existing deployment file. Keep the live copy of that configuration file and do not overwrite it with this package.

The alternate `SceneGenerator` source was included under `reference/` for comparison only; it is not loaded by the application.

## Validation performed

- `node --check js/MapController.js`
- PHP syntax checks on the included PHP files
- JSON parsing checks on the included data files

This is a focused first iteration, not a claim that Foundry VTT v14 scene export has been fully implemented or integration-tested. The current UI still exports a PNG; the server-side SceneGenerator endpoint is a separate existing path.


### Follow-up fixes
- Exterior red weapon hardpoints now use a consistent long-axis orientation along the local hull tangent; side hardpoints no longer rotate a tall rectangle perpendicular to the hull edge.
- Bootstrap flex utilities now govern the Expansion Bay Systems card/list relationship, with a bounded responsive map viewport determining the desktop row height.
- Regenerate Layout now changes the room-side preference, shifts preferred placement slots, and rotates equal-priority/equal-area room groups in addition to reseeding candidate selection.


### Update 5 — map navigation
- Added zoom out, zoom percentage/reset, zoom in, and Fit controls to the map toolbar.
- Added Ctrl/Command + mouse-wheel zoom anchored approximately around the pointer; ordinary wheel scrolling remains available for panning through large maps.
- Zoom is a viewport-only transform. The underlying map data and PNG export dimensions/rendering remain at their original resolution.
- Zoom is preserved when the map is regenerated or redrawn.


### Update 6 — layout validation
- Added a layout geometry check after each map render. It checks room dimensions and frame bounds, room-to-room overlaps, door marker geometry, corridor dimensions/bounds, and invalid wall segments.
- Added a compact PASS/error/warning badge and an on-page list of detected issues. The check is diagnostic only: it does not silently move rooms or prevent rendering/export.
- This validates the generated geometry against the rectangular frame and data structures; it does not prove that every room is contained by the irregular outer hull silhouette or that every passage is traversable.


### Update 6.1 — Layout validation startup fix
- Added cache-busting versions to the JavaScript asset URLs so browsers load the validation code shipped with this release instead of an older cached script.
- The initial validation panel now reports initialization/render failures instead of remaining on its waiting state indefinitely.
- Explicitly initializes the validation panel after the first successful map render.


### Update 7 — automatic layout repair
- Changed layout validation from warning-only diagnostics into a repair pass that runs before rendering and PNG export.
- Repairs room placement by clamping rooms to the rectangular frame and searching for a nearby non-overlapping position.
- Repositions room door markers onto the room boundary and rebuilds wall geometry after room placement corrections.
- Stops flagging exterior airlock connector spurs as defects because those connectors are intentionally outside the interior rectangular frame.
- Reports corrections in the layout status and distinguishes geometry that could not be repaired automatically.
- The repair pass currently validates against the rectangular interior frame; it does not yet guarantee room containment within the full irregular hull silhouette or solve connectivity/pathfinding failures.


### Update 7.1 — Silent automatic layout repair
- Removed layout validation status and correction details from the user interface.
- Automatic layout repair still runs during map generation; repair diagnostics are no longer displayed in the UI.


### Update 8 — Hull hardpoint edge alignment
- Hardened hull-edge intersection calculations for exterior weapon hardpoints. Exact-axis edges and shared vertices are handled instead of being skipped, duplicate vertex hits are merged, and the selected point/tangent is calculated in the same scaled coordinate space as the rendered hull.
- Hardpoints retain their exact hull-edge anchor coordinates for consistent rendering and future geometry checks.
- This is a targeted geometry correction; it does not change room generation, the hull silhouette, or export resolution.
