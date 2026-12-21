# Starship Interior Generator — Update Roadmap

Branch: `refactor/application-rebuild-2026-12-21`

## Working rules
- Preserve the existing generator and working UI; refactor incrementally.
- Do not replace a working subsystem without first documenting its inputs, outputs, and behavior.
- Each patch must have a narrow scope and a separate commit.
- Do not claim runtime/browser verification unless it has actually been performed.
- Every generated layout must report incomplete placement or validation failures; never silently discard requested rooms.
- Keep dependencies free, pinned, and locally hosted where practical.

## Phase 1 — Reliability and correctness (current)
### Critical
- [x] Restore a self-contained, validated Foundry export path without the missing `config/paths.php` dependency.
- [ ] Verify export behavior against a real Foundry VTT v14 import; confirm image path and scene schema.
- [x] Make room placement failures explicit and visible.
- [x] Validate generated layouts after repair and report errors/warnings to the user.
- [x] Add automated PHP/JSON/JavaScript static validation in GitHub Actions.
- [ ] Add baseline generation fixtures and browser-level regression tests.

### High
- [x] Remove redundant controller routing hooks.
- [ ] Replace CDN dependencies with locally hosted, pinned free dependencies.
- [x] Add startup configuration validation for frame definitions, component dimensions, bay costs, and layout definitions.
- [x] Add generation timing and diagnostic counters.
- [x] Prevent repeated full generation for presentation-only changes (hull visibility and viewport resize).

## Phase 2 — Geometry and layout quality
- [x] Replace sampled hull containment with polygon/rectangle containment checks, including concave-edge intrusion detection.
- [x] Validate room-to-corridor and door connectivity, including reachability through the primary corridor network.
- [x] Validate airlock chambers, inner hatches, storage closet doors, and weapon mount geometry/anchors.
- [x] Cache immutable hull points by unique hull definition for reuse across geometry calculations.
- [x] Improve packing with a spatial index while preserving deterministic seeded behavior.
- [x] Report expansion-bay capacity errors before expensive generation.
- [x] Report expansion-bay geometric constraints before expensive generation.

## Phase 3 — Maintainable JavaScript architecture
- [x] Extract configuration data loading and validation from MapController.
- [x] Extract stat-block parsing into a standalone tested module.
- [ ] Extract map navigation and export.
  - [x] Extract pan, zoom, fit-to-viewport, and navigation event binding into MapNavigation.
  - [x] Extract the existing PNG export action into a dedicated module.
  - [x] Add/extract a browser-side Foundry export action alongside PNG export.
- [x] Extract the build/repair/validation generation pipeline into a dedicated module, keeping UI state and rendering in MapController.
- [x] Extract frame metadata resolution and crew-quarter sizing into a dedicated tested module.
- [x] Extract auxiliary structure generation into a dedicated module.
- [x] Extract hull polygon, boundary, edge, containment, and padding calculations into a dedicated module.
- [x] Extract room-door creation, repair normalization, and corridor-network reachability/door connectivity checks into a dedicated module.
- [x] Extract frame, mandatory-room, corridor, room-packing, and auxiliary-geometry assembly into a dedicated module.
- [x] Preserve current public interfaces during each extraction.
- [ ] Add unit tests for packing, geometry, and configuration parsing.

## Phase 4 — UI and usability
- [x] Add expansion-bay search and category filtering.
- [x] Show available capacity and reject invalid expansion-bay selections.
- [x] Add room-label and grid visibility controls.
- [ ] Show map dimensions, grid dimensions, active deck, and generation diagnostics.
- [ ] Improve keyboard focus and accessibility.
- [ ] Keep the viewport-filling desktop layout and responsive smaller-screen behavior.

## Phase 5 — Foundry VTT v14 integration
- [ ] Verify scene JSON against a v14-created reference scene.
- [ ] Verify wall coordinates, door states, grid units, image dimensions, and image path.
- [x] Add client-side export diagnostics and server-side wall-boundary validation.
- [ ] Test import into a clean Foundry v14 world.
- [ ] Keep PNG-only export available independently of Foundry export.

## Acceptance criteria
A patch is complete only when:
1. PHP files pass `php -l`.
2. JSON files parse successfully.
3. JavaScript files pass syntax checks.
4. A baseline set of ship frames and layouts generates without uncaught errors.
5. Requested rooms are either placed or explicitly reported as unplaced.
6. Validation failures are visible and do not masquerade as a successful generation.
7. Existing PNG export and current UI controls remain functional.

## Patch batch — 2026-12-21
Implemented on the refactor branch:
- Added configurable export paths, defaulting to the system temporary directory outside the web root.
- Hardened Foundry export input validation, image MIME verification, wall validation, output directory checks, and atomic file writes.
- Added JSON error responses and appropriate HTTP status codes to the export route.
- Removed the duplicate frame-controller routing hook.
- Preserved the room packer's array return contract while attaching an `unplacedRooms` diagnostic list.
- Added visible generation diagnostics for unplaced rooms, unfixable repairs, validation errors, and warnings.
- Removed the unused html2canvas CDN script; PNG export already uses the native Canvas API.

Not yet verified in a live PHP/Apache browser session:
- PHP syntax and filesystem permissions.
- Actual Foundry VTT v14 scene import.
- Browser generation behavior across all frames and layouts.
- Whether existing consumers rely on a specific export output directory. Configure `STARSHIP_FOUNDRY_DATA_DIR` and `STARSHIP_EXPORTS_DIR` if required.


## Patch batch — automated validation
- Added `.github/workflows/validate.yml` to lint every tracked PHP source file, parse every JSON file under `data/`, and syntax-check each JavaScript file with Node.js.
- Runs on pushes and pull requests targeting `main` and the refactor branch, and supports manual dispatch.
- This is static validation only; it does not claim to test browser rendering, map generation behavior, or Foundry import.


## Patch batch — baseline regression tests
- Added `tests/map-packer.test.cjs` using Node's built-in test runner; no third-party test dependency is required.
- Tests ship-frame data structure, expansion-bay and layout definitions, deterministic room packing, explicit unplaced-room reporting, overlap detection, and simple overlap repair.
- GitHub Actions now runs these regression tests as part of validation.
- Browser rendering, complete frame/layout generation, and Foundry import remain separate unverified integration tests.

## Patch batch — startup configuration validation
- Added a dependency-free configuration validator and run it once after the three configuration sources load.
- Checks frame names/sizes/crew ranges/mount arrays, mandatory room dimensions, expansion bay dimensions and slot costs, optional frame grid overrides, and required layout definitions/hallway styles.
- Invalid configuration now stops initialization and reports the specific configuration errors instead of allowing generation to proceed with malformed data.
- Added passing/failing validator fixtures to the Node regression suite.
- Corrected the malformed GitHub Actions regression-test step so the workflow invokes the test runner as a real step.
- Static CI validation is configured; the branch has not been browser-tested in this session.

## Patch batch — expansion-bay generation constraints
- Added a pure capacity validator for expansion-bay quantities, per-bay slot costs, and frame capacity.
- Removed silent quantity truncation. Over-capacity or invalid quantities now stop generation and display a clear error without changing the user's entered quantities.
- Added regression tests for valid selections, capacity overflow, invalid quantities/costs, zero-capacity frames, and unlimited-capacity frames.
- Restored layout validation and generation diagnostics in the render path so room-placement and geometry issues are surfaced after generation.
- Browser interaction and full CI validation remain pending; no live browser test is claimed.


## Patch batch — room door connectivity validation
- Extended post-repair geometry validation to check that each valid room door touches its room boundary and intersects at least one valid corridor rectangle.
- Disconnected doors are reported as warnings rather than hard errors, preserving visibility without incorrectly rejecting layouts where a door may be intentionally decorative.
- Added regression tests for disconnected and connected door/corridor geometry.
- Full browser generation and live CI execution remain unverified.


## Patch batch — auxiliary ship geometry validation
- Added post-generation checks for airlock door rectangles, chamber rectangles, and inner hatch geometry.
- Added storage closet and closet-door geometry checks.
- Added weapon mount rectangle, hull-anchor, and firing-arc checks.
- Invalid dimensions are errors; incomplete anchors or disconnected hatch/door geometry are warnings.
- Added regression tests for valid and malformed auxiliary geometry.
- Full ship-frame browser generation and live Foundry validation remain pending.


## Patch batch — spatially indexed collision checks
- Added a uniform-grid spatial index to limit room collision queries to nearby rectangles.
- Applied it to initial room packing and the layout repair pass.
- Kept exact rectangle intersection checks after broad-phase lookup, preserving existing gap and collision semantics.
- Added regression coverage for unique nearby query results and non-overlapping packed rooms.
- Expected benefit increases with room count; small layouts retain minimal indexing overhead.
- Browser profiling and full regression execution remain pending.


## Patch batch — generation timing and counters
- Added per-generation timing for layout construction, geometry repair, validation, canvas rendering, and total elapsed time.
- Recorded room, corridor, wall, placement-failure, and validation issue counts on the generated map data for inspection.
- Included elapsed time and corridor/wall counts in the Bootstrap generation toast.
- Map-rendering exceptions now also produce a danger toast in addition to the inline canvas error.
- Browser profiling and full frame/layout regression remain pending.


## Patch batch — presentation-only viewport resize
- Changed the debounced browser resize handler to redraw the existing map presentation instead of rerunning layout generation, repair, and validation.
- Preserves the current generated geometry and avoids changing the layout seed or placement when the browser viewport changes.
- Full browser interaction testing remains pending.


## Patch batch — retryable application initialization
- Centralized map initialization behind a shared promise so startup and the Generate Map action cannot launch competing initialization attempts.
- Clear the cached promise when initialization rejects, allowing a later Generate Map click to retry after transient script/data/network failures instead of awaiting the same permanently rejected promise.
- Browser retry behavior remains pending deployment verification.


## Patch batch — cached hull point geometry
- Cached parsed hull vertices by their source hull path so repeated boundary, containment, and edge calculations reuse the same point array.
- Froze cached arrays and their point objects to prevent one geometry operation from corrupting later calculations that share the cache.
- Added regression coverage for cache reuse, immutability, and separation of different hull definitions.
- Browser profiling remains pending; this removes repeated path parsing but does not claim a measured frame-time improvement.


## Patch batch — polygon-based hull containment
- Replaced the 7×7 sampled rectangle test with four-corner polygon containment plus polygon-edge intersection checks.
- Detects concave hull vertices and edges intruding into a rectangle even when its corners are inside the hull.
- Rejects invalid/non-positive rectangle and hull dimensions.
- Added regression tests for concave-notch rejection and valid convex containment.
- Browser generation across all frame families and layouts remains pending.


## Patch batch — configuration data loader extraction
- Added `ConfigDataLoader` to resolve JSON paths relative to the controller script, fetch configuration, parse JSON, and validate definitions.
- Reduced `MapController.init()` to consuming the validated configuration and initializing UI bindings.
- Added isolated regression tests for URL resolution, HTTP errors, malformed JSON, validation failures, and missing script discovery.
- Browser initialization and deployment verification remain pending.


## Patch batch — expansion-bay geometry preflight
- Validate selected expansion-bay dimensions against the frame's available side width and usable length before constructing layout geometry or running room packing.
- Reject malformed positive-grid dimensions with a clear Bootstrap toast and capacity status message.
- Added regression coverage for fitting bays, excessive width, excessive length, unselected bays, and malformed dimensions.
- Full frame/layout browser verification remains pending.


## Patch batch — stat-block parser extraction
- Added a pure `StatBlockParser` module that extracts ship name, frame, crew-quarters tier, expansion-bay quantities, and complement from pasted stat blocks.
- Kept DOM updates, frame-option matching, guest-quarter inference, and map regeneration in `MapController`.
- Added parser regression tests and loaded the parser before the controller.
- Browser verification with representative live stat blocks remains pending.


## Patch batch — map navigation extraction
- Moved drag-to-pan, zoom controls, modifier-wheel zoom, zoom clamping, and fit-to-viewport behavior into `js/MapNavigation.js`.
- Kept existing `MapController` method names as compatibility delegates so existing initialization and UI bindings continue to call the same interface.
- Added unit tests for zoom clamping and state-preserving zoom calculations.
- PNG and Foundry export extraction remains a separate follow-up; browser interaction testing is pending.


## Patch batch — PNG export extraction
- Moved PNG rendering, filename creation, download-link handling, and export error reporting into `js/MapExport.js`.
- Kept `MapController.exportPNG()` as a compatibility delegate and preserved the existing button binding and PNG-only workflow.
- Added regression tests for filename sanitization and fallback names.
- Added a browser-side Foundry export action that renders the current map as PNG, serializes wall segments, posts to the existing validated `export_scene` endpoint, and reports the generated files through a Bootstrap toast.
- Added regression tests for grid dimensions, wall coordinate scaling, and door markers.
- Server-side Foundry schema, image path configuration, and import into a live Foundry VTT v14 world remain unverified. The endpoint writes files to the configured Foundry data directory; this patch does not automate copying into a world's `scenes` folder.
- Browser download and Foundry import testing remain pending.


## Patch batch — expansion-bay search and category filtering
- Added a case-insensitive search field that matches expansion-bay names and keys.
- Added category filtering for crew, medical, science, engineering, cargo, defense, transport, recreation, and special systems.
- Kept all bay quantity inputs in the DOM while filtering visibility, so selected quantities are retained when users change filters.
- Added isolated category and search regression tests.
- Browser interaction and full automated test execution remain pending.


## Patch batch — keyboard focus visibility
- Added a high-contrast cyan focus ring for keyboard-focused links, buttons, form controls, and other focusable elements.
- Kept the borderless interface styling; focus visibility uses an outline and soft halo rather than restoring control borders.
- Mouse-only focus does not receive the keyboard indicator.
- Keyboard navigation and screen-reader behavior still require browser verification.


## Patch batch — map display controls
- Added independent Grid and Room Labels checkboxes beside the existing hull visibility control.
- Visibility changes redraw the existing map presentation without rebuilding room placement or geometry.
- Added clipped, size-aware room labels to the Canvas renderer.
- PNG and Foundry image exports use the current hull, grid, and room-label display settings; the existing export behavior keeps grid lines off for exported images.
- Browser visual verification remains pending.


## Patch batch — live map information panel
- Added map pixel dimensions and approximate grid dimensions.
- Added active deck and room, corridor, and wall counts.
- Added total generation time and layout, repair, validation, and render phase timings.
- Metrics are populated after map generation and do not trigger additional layout work.
- Browser verification remains pending.


## Patch batch — corridor network normalization
- Merge overlapping or directly adjacent collinear corridor segments before wall generation and auxiliary corridor processing.
- Remove invalid zero/negative-size corridor rectangles from the normalized network.
- Preserve perpendicular corridor crossings as intentional junctions; no geometric union is applied across different axes.
- Added regression tests for vertical/horizontal merging, invalid segments, source immutability, and preserved perpendicular junctions.
- Browser geometry inspection and full CI execution remain pending.


## Patch batch — balanced room placement candidates
- Replaced randomized candidate shuffling with deterministic nearest-band ranking.
- Rooms now prefer their assigned vertical band, reducing avoidable clustering while preserving side preference and collision checks.
- Crew quarters retain an aft/bottom-deck preference.
- Seeded layout revisions retain repeatable variation through their existing phase offset.
- Added regression coverage for deterministic output, spatial distribution, and hull-bound placement.
- Browser visual verification and full test execution remain pending.


## Patch batch — primary corridor reachability
- Added a corridor connectivity graph rooted at the primary corridor rectangle.
- Corridor rectangles are considered connected when they touch or overlap, including perpendicular junctions.
- Validation now reports corridor segments isolated from the primary network.
- Room doors must intersect the primary connected corridor component, not merely an unrelated corridor rectangle.
- Added regression tests for isolated corridors, unreachable room doors, and rooms connected through a junction.
- Browser visual verification and full automated test execution remain pending.


## Patch batch — layout generation pipeline extraction
- Added `js/LayoutGeneration.js` to own the ordered build, repair, and validation phases and their generation metrics.
- Kept input gathering, capacity/geometry preflight, rendering, UI state, and diagnostics in `MapController`.
- Preserved the existing `buildLayoutData()` method and map-data return shape; the controller now supplies callbacks and arguments to the extracted pipeline.
- Added regression tests for phase ordering, metrics, returned map data, and required dependencies.
- Browser generation and full automated test execution remain pending.


## Patch batch — frame configuration extraction
- Added `js/FrameConfiguration.js` to resolve frame metadata, grid dimensions, expansion-bay capacity, frame family, deck count, crew limits, mounts, and drone status.
- Moved crew-quarter grid sizing and tier adjustments into the same pure module.
- Kept `MapController.getFrameConfig()` and `crewQuartersGrid()` as compatibility delegates; existing callers and `buildLayoutData()` retain their interfaces.
- Added regression coverage for component grid overrides, frame defaults, unlimited bay capacity, drone detection, and crew-quarter sizing thresholds.
- Browser generation and automated test execution remain pending.


## Patch batch — layout geometry extraction
- Added `js/LayoutGeometry.js` to build frame bounds, mandatory rooms, corridor networks, packed room inputs, doors, walls, airlocks, storage closets, weapon mounts, and final canvas/map dimensions.
- `MapController.buildLayoutData()` remains as a compatibility adapter, passing configuration and geometry dependencies explicitly; the extracted module no longer reads controller state or DOM values directly.
- Added an isolated regression fixture for basic frame geometry using injected dependencies.
- Browser generation across frame sizes/archetypes and automated test execution remain pending.


## Patch batch — auxiliary structure extraction
- Added `js/AuxiliaryStructures.js` for airlock/chamber/spur placement, deterministic storage closet placement, and weapon mount placement.
- Kept `MapGeometry` public methods intact as compatibility delegates, injecting hull-boundary, hull-edge, and key-normalization helpers.
- Added an isolated regression test for the extracted module and weapon mount output.
- Full test execution and browser verification remain pending.


## Patch batch — hull geometry extraction
- Added `js/HullGeometry.js` for hull path definitions, cached polygon parsing, boundary intersections, edge-point resolution, point/rectangle containment, and hull-padding calculations.
- Preserved `MapGeometry` public methods as delegates so existing callers and auxiliary structures retain their interfaces.
- Added regression tests for polygon caching, hull boundaries, edge points, rectangle containment, and padding defaults.
- Automated test execution and browser verification remain pending.


## Patch batch — wall geometry extraction
- Added `js/WallGeometry.js` to own room-wall construction, room-door openings, corridor clipping, and corridor-side wall openings.
- Kept `MapGeometry.clipWallAgainstCorridors()` and `MapGeometry.buildWalls()` as compatibility delegates.
- Loaded the wall module before MapGeometry and added regression tests for door openings, corridor clipping, and spur handling.
- Automated test execution and browser/Foundry wall rendering verification remain pending.


## Patch batch — room door geometry extraction
- Added `js/DoorGeometry.js` for room-door creation, repair normalization, primary-corridor reachability, and door-to-network validation.
- Updated `MapPacker` to delegate door operations while preserving existing packing, repair, and validation results.
- Loaded the module before MapPacker and added focused regression tests for door placement, normalization, connectivity, invalid geometry, and detached markers.
- Automated test execution and browser layout verification remain pending.


## Patch batch — corridor geometry extraction
- Added `js/CorridorGeometry.js` for corridor normalization/merging and primary-network connectivity traversal.
- Preserved `MapPacker.normalizeCorridors()` and `DoorGeometry.getReachableCorridorIndices()` as compatibility delegates.
- Added regression coverage for invalid corridor filtering, collinear merging, network reachability, and disconnected segments.
- Automated tests and browser layout verification remain pending.


## Patch batch — room placement and spatial index extraction
- Added `js/SpatialIndex.js` for uniform-grid candidate lookup and exact rectangle overlap predicates.
- Added `js/RoomPlacement.js` for deterministic vertical candidate ranking and preferred-side selection.
- Preserved MapPacker methods as compatibility delegates and retained the existing packing orchestration/fallback scans.
- Added focused regression tests for spatial lookup, overlap boundaries, candidate ordering, and aft crew-quarter preference.
- Automated tests and browser layout verification remain pending.


## Patch batch — semantic room placement weighting
- Added deterministic placement roles for cargo, engineering, and crew quarters.
- Cargo holds prefer clustering around previously placed cargo rooms.
- Engineering rooms prefer the power core's vertical position.
- Crew quarters target the hull's vertical center and maintain a 48-pixel clearance from the power core during initial packing and repair; bridge clearance remains.
- Added focused regression tests for room roles, cargo grouping, engineering proximity, crew centralization, and power-core clearance.
- Preferences remain subject to hull dimensions, collision checks, and corridor-side placement constraints.


## Patch batch — optional ordinary interior rooms
- Added opt-in checkboxes for Meeting Room, Galley, Mess Hall, Lounge, Captain's Quarters, Officer Quarters, Guest Quarters, Washroom, Utility Room, Storage Room, and Observation Lounge below Crew Quarters.
- Ordinary rooms are generated only when selected and are not Expansion Bays or ship-stat entries. Standard rooms use 10×10 ft footprints; the three quarters options use 10×20 ft footprints.
- Removed the previous automatic Mess Hall placement on larger frames so Mess Hall is genuinely optional.
- Optional rooms appear on Deck 1 of multi-deck ships. Existing Expansion Bay definitions and capacity accounting remain unchanged.
- Recolored auxiliary storage closets from yellow to neutral gray.
- Browser generation and visual verification remain pending.

- Follow-up correction: excluded Meeting Room, Guest Quarters, and Lounge from the ordinary-room menu because the Expansion Bay catalog already provides Conference & Meeting Rooms, Guest Quarters, and Recreation Suite (Lounge). The ordinary-room menu therefore avoids duplicating those bay facilities.


## Patch batch — optional room furniture details
- Added simple furniture/fixture linework for Captain's Quarters, Officer Quarters, Washroom, Utility Room, Storage Room, and Observation Lounge.
- Galley and Mess Hall continue using the existing dining/preparation furniture treatment.
- Added focused renderer regression tests for the new room-specific furniture branches.
- Automated validation and browser rendering verification are pending.


## Patch batch — offset room placement and short corridor connectors
- Added deterministic horizontal offsets to a subset of packed rooms, creating staggered rather than uniformly aligned room rows.
- Offset rooms receive short 32-pixel-wide connector corridors with door markers at the room boundary; connector segments are merged into the primary corridor network before wall construction.
- Kept direct-to-main-corridor placement as the fallback when an offset does not fit or its connector would intersect another room.
- Added regression coverage for connector geometry and room-door reachability.
- Browser visual inspection and full CI execution remain pending.

## Patch batch — passable corridor junctions and wall openings
- Rebuilt corridor boundary wall generation to subtract openings wherever another corridor intersects a corridor side, including perpendicular branches and T-junctions.
- Preserved wall segments away from junctions so openings are limited to actual corridor intersections.
- Applied the same interval subtraction to room-door openings along corridor boundaries, preventing a door marker from being visually backed by a corridor wall.
- Added focused regression tests for branch junctions, perpendicular crossings, and room-to-corridor door passages.
- Automated execution and browser rendering remain unverified; inspect the generated map after syncing, especially offset-room connectors and T-junctions.

## Patch batch — corridor union perimeter and side-passage openings
- Replaced per-rectangle corridor wall drawing with perimeter extraction from the connected corridor union, preventing internal seams from being rendered as walls where corridor rectangles overlap or join.
- Removed wall segments across flush side passages and perpendicular junctions using geometric edge intersections rather than approximate door-center matching.
- Door openings are now cut only when the actual door rectangle intersects a corridor perimeter edge, avoiding unrelated projected openings.
- Added regression cases for flush side branches and overlapping corridor seams.
- Bumped the WallGeometry script cache token so browsers load the corrected wall builder.
- Automated test execution and browser rendering remain unverified; inspect offset-room connectors and side branches after syncing.


## Patch batch — power core corridor doorway alignment
- Removed the minimum corridor-length extension when the corridor terminates at the power core, so its endpoint is calculated from the exact room boundary rather than extending past it.
- Increased the power core doorway opening slightly and extended its marker across both sides of the room/corridor boundary to avoid a visible hairline separation.
- Added regression coverage for an uninterrupted corridor-to-power-core doorway.
- Browser rendering remains pending.


## Patch batch — Foundry export preflight validation
- Added client-side validation before a Foundry export request is sent.
- Rejects invalid canvas dimensions, grid sizes beyond Foundry's 500-square limit, malformed image data URIs, excessive wall counts, and non-finite wall coordinates.
- Removes zero-length wall segments before serialization and preserves door markers and grid-coordinate scaling.
- Added regression tests for each preflight condition.
- Server-side validation remains authoritative; a real Foundry v14 import is still required to verify scene schema and image-path behavior.


## Patch batch — Foundry scene pre-export report
- Added a structured validation report before scene submission, including canvas dimensions, Foundry grid dimensions, wall totals, door-marker totals, duplicate wall segments, and wall endpoints outside the canvas.
- Export success notifications now include wall/door totals and identify any warnings for review.
- Added regression tests for clean reports, missing walls/doors, duplicate walls, and out-of-bounds walls.
- This is a client-side geometry sanity check, not a substitute for importing the exported scene into Foundry VTT v14. Foundry schema/path compatibility remains an open verification task.


## Patch batch — server-side Foundry geometry guard
- The export controller now independently rejects wall endpoints outside the generated Foundry scene rectangle before writing either output file.
- The export response now includes the actual scene pixel dimensions and server-counted door segments alongside image dimensions and wall totals.
- This complements (rather than trusts) the browser-side preflight report; malformed requests cannot bypass the wall-boundary check by calling the PHP route directly.
- The check validates the generated geometry envelope only. Foundry VTT v14 document-schema compatibility, relative image-path behavior, and a clean-world import remain unverified until tested against a real v14 scene.


## Patch batch — archetype-driven functional room zoning
- The existing Linear Symmetrical, Cross Shaped, and Compact Linear choices now pass their identity into room placement rather than only changing corridor width/topology.
- Room roles now include crew quarters (including captain/officer quarters), cargo/storage, engineering, communal spaces, and utility/service rooms.
- Candidate ranking gives each archetype a distinct bow-to-aft zoning profile: cross-shaped layouts bias crew and communal spaces forward of the cross passage; linear layouts favor a more even crew midship zone; compact-linear layouts use a tighter forward crew/communal grouping.
- Cargo remains grouped and aft-biased; engineering remains aligned near the Power Core when available.
- This is a placement-priority improvement, not yet a hard adjacency or corridor-avoidance constraint. Follow-up work should validate the generated layouts and refine cross-passage room clearance.


## Patch batch — sample-inspired layout archetypes
- Applied the three supplied floor-plan references as distinct layout strategies rather than copying their room outlines.
- Linear Symmetrical now explicitly represents the central-spine pattern from sample 1: a continuous bow-to-aft passage with room rows and functional spaces zoned along the deck.
- Added Functional Freighter, inspired by sample 2: bridge and habitation forward, specialist support amidships, and cargo/industrial spaces grouped aft.
- Added Radial Hub, inspired by sample 3: a widened communal hub around midship with lateral circulation spokes joining the central spine and room wings.
- Added medical and science room roles to functional zoning; existing Linear, Cross Shaped, and Compact Linear choices remain available.
- The archetypes guide candidate ranking and corridor topology; placement still respects hull bounds, room collisions, door access, and power-core/bridge clearances. Complex radial room adjacency and multi-deck sample-specific zoning remain follow-up refinements.
