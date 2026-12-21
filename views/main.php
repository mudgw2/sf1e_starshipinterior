<?php
require_once __DIR__ . '/../controllers/ShipController.php';
$starshipBaseFrames = ShipController::getFramesData();
$componentsPath = __DIR__ . '/../data/components.json';
$componentsData = is_file($componentsPath)
    ? json_decode(file_get_contents($componentsPath), true)
    : [];
$expansionBays = is_array($componentsData['expansion_bays'] ?? null)
    ? $componentsData['expansion_bays']
    : [];
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Starfinder 1e Starship Interior Generator</title>
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css">
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.0/font/bootstrap-icons.css">
    <link rel="stylesheet" href="css/app.css?v=20261221-map-info-dialog">
</head>
<body class="p-3">

<main class="container-fluid px-2 px-md-3">
    <div class="d-flex justify-content-between align-items-center mb-3">
        <h4 class="text-info m-0 d-flex align-items-center gap-2 page-title">
            <i class="bi bi-rocket-takeoff-fill"></i> Starfinder 1e Starship Interior Generator
        </h4>
    </div>

    <div class="row g-3 align-items-stretch">
        <div class="col-12 col-lg-4 d-flex flex-column configuration-column">
            <div class="card card-custom p-3 mb-3 flex-shrink-0">
                <h6 class="text-info d-flex align-items-center gap-2 mb-2">
                    <i class="bi bi-box-arrow-in-right"></i> Import Stat Block (Optional)
                </h6>
                <textarea id="statBlockInput" class="form-control mb-2" rows="3" placeholder="Paste Starship Stat Block here..."></textarea>
                <button id="btnParseStatBlock" class="btn btn-outline-info w-100 fw-bold">
                    <i class="bi bi-lightning-charge-fill"></i> Parse Stat Block
                </button>
            </div>

            <div class="card card-custom p-3 d-flex flex-column flex-grow-1 config-card">
                <h6 class="text-info d-flex align-items-center gap-2 mb-3">
                    <i class="bi bi-sliders"></i> Manual Configuration
                </h6>

                <div class="mb-3">
                    <label class="form-label fw-bold">Ship Name <span class="text-danger">*</span></label>
                    <input type="text" id="shipName" class="form-control" value="Pegasus Explorer" required>
                </div>

                <div class="mb-3">
                    <label class="form-label fw-bold">Ship Frame <span class="text-danger">*</span></label>
                    <select id="shipFrame" class="form-select" required>
                        <?php foreach ($starshipBaseFrames as $index => $frame): ?>
                            <option value="<?= htmlspecialchars(strtolower($frame['name'])) ?>" <?= strtolower($frame['name']) === 'explorer' ? 'selected' : '' ?>>
                                <?= htmlspecialchars($frame['name']) ?> (<?= htmlspecialchars($frame['size']) ?>)
                            </option>
                        <?php endforeach; ?>
                    </select>
                </div>

                <div class="mb-3">
                    <label class="form-label fw-bold">Layout Archetype <span class="text-danger">*</span></label>
                    <select id="layoutArchetype" class="form-select" required>
                        <option value="linear">Linear Symmetrical</option>
                        <option value="compact">Cross Shaped</option>
                        <option value="linear_narrow">Compact Linear</option>
                    </select>
                </div>

                <div class="mb-3">
                    <label for="crewQuarters" class="form-label fw-bold">Crew Quarters <span class="text-danger">*</span></label>
                    <select id="crewQuarters" class="form-select" required>
                        <option value="common">Common Crew Quarters</option>
                        <option value="good" selected>Good Crew Quarters</option>
                        <option value="luxurious">Luxurious Crew Quarters</option>
                    </select>
                </div>

                <div class="optional-room-section mb-3" id="optionalRoomsContainer">
                    <div class="form-label fw-bold mb-2">Optional Interior Rooms</div>
                    <div class="optional-room-grid">
                        <div class="form-check"><input class="form-check-input" type="checkbox" id="optionalRoom_galley" value="galley"><label class="form-check-label" for="optionalRoom_galley">Galley</label></div>
                        <div class="form-check"><input class="form-check-input" type="checkbox" id="optionalRoom_mess_hall" value="mess_hall"><label class="form-check-label" for="optionalRoom_mess_hall">Mess Hall</label></div>
                        <div class="form-check"><input class="form-check-input" type="checkbox" id="optionalRoom_captains_quarters" value="captains_quarters"><label class="form-check-label" for="optionalRoom_captains_quarters">Captain's Quarters</label></div>
                        <div class="form-check"><input class="form-check-input" type="checkbox" id="optionalRoom_officer_quarters" value="officer_quarters"><label class="form-check-label" for="optionalRoom_officer_quarters">Officer Quarters</label></div>
                        <div class="form-check"><input class="form-check-input" type="checkbox" id="optionalRoom_washroom" value="washroom"><label class="form-check-label" for="optionalRoom_washroom">Washroom</label></div>
                        <div class="form-check"><input class="form-check-input" type="checkbox" id="optionalRoom_utility_room" value="utility_room"><label class="form-check-label" for="optionalRoom_utility_room">Utility Room</label></div>
                        <div class="form-check"><input class="form-check-input" type="checkbox" id="optionalRoom_storage_room" value="storage_room"><label class="form-check-label" for="optionalRoom_storage_room">Storage Room</label></div>
                        <div class="form-check"><input class="form-check-input" type="checkbox" id="optionalRoom_observation_lounge" value="observation_lounge"><label class="form-check-label" for="optionalRoom_observation_lounge">Observation Lounge</label></div>
                    </div>
                    <small class="text-secondary">Standard rooms: 10×10 ft. Quarters: 10×20 ft. These do not use Expansion Bay capacity.</small>
                </div>

                <div class="d-flex justify-content-between align-items-center mb-2">
                    <label class="form-label text-light mb-0 fw-bold">Expansion Bay Systems</label>
                    <small id="bayCapacityStatus" class="text-info fw-semibold">Available Bays: 4</small>
                </div>
                <div class="bay-filter-tools mb-2">
                    <input id="baySearch" class="form-control form-control-sm mb-2" type="search" placeholder="Search expansion bays..." aria-label="Search expansion bays">
                    <select id="bayCategory" class="form-select form-select-sm" aria-label="Filter expansion bays by category">
                        <option value="all">All categories</option>
                        <option value="crew">Crew &amp; quarters</option>
                        <option value="medical">Medical</option>
                        <option value="science">Science &amp; research</option>
                        <option value="engineering">Engineering &amp; technology</option>
                        <option value="cargo">Cargo &amp; storage</option>
                        <option value="defense">Security &amp; defense</option>
                        <option value="transport">Transport &amp; vehicles</option>
                        <option value="recreation">Recreation &amp; amenities</option>
                        <option value="special">Special systems</option>
                    </select>
                </div>
                <div id="expansionBaysContainer" class="border rounded p-2 bg-dark overflow-auto" aria-label="Expansion bay component selections">
                    <?php if (!$expansionBays): ?>
                        <div class="bay-load-error">Expansion bay definitions could not be read from data/components.json.</div>
                    <?php else: ?>
                        <?php ksort($expansionBays, SORT_NATURAL | SORT_FLAG_CASE); ?>
                        <?php foreach ($expansionBays as $key => $bay): ?>
                            <?php
                                $bayName = (string)($bay['name'] ?? $key);
                                $minGrid = $bay['min_grid'] ?? [2, 2];
                                $costSlots = max(1, (int)($bay['bays_required'] ?? 1));
                            ?>
                            <div class="bay-option d-flex align-items-center justify-content-between mb-2 pe-2">
                                <div class="d-flex align-items-center flex-grow-1">
                                    <input
                                        class="form-control form-control-sm room-qty ms-1"
                                        type="number" min="0" max="99" value="0"
                                        id="bay_<?= htmlspecialchars((string)$key, ENT_QUOTES, 'UTF-8') ?>"
                                        data-key="<?= htmlspecialchars((string)$key, ENT_QUOTES, 'UTF-8') ?>"
                                        data-cost="<?= $costSlots ?>"
                                        aria-label="<?= htmlspecialchars($bayName, ENT_QUOTES, 'UTF-8') ?> quantity"
                                        style="width:65px"
                                    >
                                    <label class="form-check-label text-light ms-2 text-truncate" for="bay_<?= htmlspecialchars((string)$key, ENT_QUOTES, 'UTF-8') ?>">
                                        <?= htmlspecialchars($bayName, ENT_QUOTES, 'UTF-8') ?>
                                        (<?= (int)($minGrid[0] ?? 2) ?>×<?= (int)($minGrid[1] ?? 2) ?>)
                                    </label>
                                </div>
                                <span class="badge bg-secondary ms-2"><?= $costSlots ?> <?= $costSlots === 1 ? 'Slot' : 'Slots' ?></span>
                            </div>
                        <?php endforeach; ?>
                    <?php endif; ?>
                </div>
            </div>
        </div>

        <div class="col-12 col-lg-8 d-flex flex-column map-column">
            <div class="card card-custom p-3 flex-grow-1 d-flex flex-column">
                <div class="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
                    <h6 class="text-info m-0 d-flex align-items-center gap-2">
                        <i class="bi bi-map-fill"></i> Generated Interior Layout
                    </h6>
                    <div class="map-toolbar">
                        <div id="deckTabs" class="btn-group btn-group-sm d-none" role="group">
                            <button type="button" class="btn btn-outline-info deck-tab active" data-deck="1">Deck 1 · Command</button>
                            <button type="button" class="btn btn-outline-info deck-tab" data-deck="2">Deck 2 · Engineering</button>
                        </div>
                        <div class="btn-group btn-group-sm" role="group" aria-label="Map zoom controls">
                            <button id="btnMapZoomOut" class="btn btn-outline-secondary" type="button" title="Zoom out" aria-label="Zoom out"><i class="bi bi-dash-lg"></i></button>
                            <button id="mapZoomLevel" class="btn btn-outline-secondary" type="button" title="Reset to 100% zoom">100%</button>
                            <button id="btnMapZoomIn" class="btn btn-outline-secondary" type="button" title="Zoom in" aria-label="Zoom in"><i class="bi bi-plus-lg"></i></button>
                        </div>
                        <button id="btnMapFit" class="btn btn-outline-secondary btn-sm d-flex align-items-center gap-1" type="button" title="Fit the entire map in the viewport">
                            <i class="bi bi-arrows-angle-contract"></i> Fit
                        </button>
                        <div class="form-check form-check-inline m-0 d-flex align-items-center gap-1">
                            <input class="form-check-input mt-0" type="checkbox" id="chkShowHull" checked>
                            <label class="form-check-label small" for="chkShowHull">Show Hull</label>
                        </div>
                        <div class="form-check form-check-inline m-0 d-flex align-items-center gap-1">
                            <input class="form-check-input mt-0" type="checkbox" id="chkShowGrid" checked>
                            <label class="form-check-label small" for="chkShowGrid">Grid</label>
                        </div>
                        <div class="form-check form-check-inline m-0 d-flex align-items-center gap-1">
                            <input class="form-check-input mt-0" type="checkbox" id="chkShowRoomLabels" checked>
                            <label class="form-check-label small" for="chkShowRoomLabels">Room Labels</label>
                        </div>
                        <button id="btnGenerateMap" class="btn btn-info btn-sm d-flex align-items-center gap-1 fw-bold" type="button" title="Generate the ship interior using the selected options">
                            <i class="bi bi-magic"></i> Generate Map
                        </button>
                        <button id="btnRegenerateLayout" class="btn btn-outline-info btn-sm d-flex align-items-center gap-1 fw-bold" type="button" title="Generate a different room arrangement for the current ship configuration">
                            <i class="bi bi-shuffle"></i> Regenerate Layout
                        </button>
                        <button id="btnExportFoundry" class="btn btn-outline-success btn-sm d-flex align-items-center gap-1 fw-bold" type="button" title="Create Foundry scene JSON and map image">
                            <i class="bi bi-box-arrow-up-right"></i> Export to Foundry
                        </button>
                        <button id="btnExportPNG" class="btn btn-success btn-sm d-flex align-items-center gap-1 fw-bold" type="button">
                            <i class="bi bi-download"></i> Download PNG
                        </button>
                    </div>
                </div>

                <div id="roomLegend" class="d-flex flex-wrap gap-2 mb-2 small text-secondary"></div>
                <button id="btnMapInfo" class="btn btn-outline-secondary btn-sm d-flex align-items-center gap-1" type="button" aria-haspopup="dialog" aria-controls="mapInfoDialog"><i class="bi bi-info-circle"></i> Map Info</button>
                <dialog id="mapInfoDialog" class="map-info-dialog" aria-labelledby="mapInfoTitle">
                    <div class="d-flex justify-content-between align-items-center gap-3 mb-3">
                        <h6 id="mapInfoTitle" class="text-info m-0"><i class="bi bi-info-circle me-1"></i> Map Information</h6>
                        <button id="btnCloseMapInfo" type="button" class="btn btn-outline-secondary btn-sm" aria-label="Close map information"><i class="bi bi-x-lg"></i></button>
                    </div>
                    <div id="mapInfoPanel" class="map-info-panel" aria-live="polite" aria-label="Map information">
                        <div class="map-info-grid">
                            <div><span class="map-info-label">Map size</span><span data-map-info="mapPixels">—</span></div>
                            <div><span class="map-info-label">Grid size</span><span data-map-info="gridSize">—</span></div>
                            <div><span class="map-info-label">Active deck</span><span data-map-info="activeDeck">—</span></div>
                            <div><span class="map-info-label">Rooms</span><span data-map-info="roomCount">—</span></div>
                            <div><span class="map-info-label">Corridors</span><span data-map-info="corridorCount">—</span></div>
                            <div><span class="map-info-label">Walls</span><span data-map-info="wallCount">—</span></div>
                            <div><span class="map-info-label">Total</span><span data-map-info="generationTime">—</span></div>
                            <div><span class="map-info-label">Layout</span><span data-map-info="layoutTime">—</span></div>
                            <div><span class="map-info-label">Repair</span><span data-map-info="repairTime">—</span></div>
                            <div><span class="map-info-label">Validation</span><span data-map-info="validationTime">—</span></div>
                            <div><span class="map-info-label">Render</span><span data-map-info="renderTime">—</span></div>
                        </div>
                    </div>
                </dialog>
                <div id="generationToastContainer" class="toast-container position-fixed top-0 end-0 p-3" aria-live="polite" aria-atomic="true"></div>
                <div id="mapCanvas" class="grid-bg rounded flex-grow-1 w-100 position-relative">
                </div>
            </div>
        </div>
    </div>
</main>

<script src="https://code.jquery.com/jquery-3.6.0.min.js"></script>
<script>
    window.baseFramesData = <?= json_encode($starshipBaseFrames, JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP) ?>;
</script>
<script src="js/ConfigValidator.js?v=20261221-config-validation"></script>
<script src="js/ConfigDataLoader.js?v=20261221-config-loader"></script>
<script src="js/GenerationConstraints.js?v=20261221-geometry-preflight"></script>
<script src="js/StatBlockParser.js?v=20261221-stat-block-parser"></script>
<script src="js/BayCatalog.js?v=20261221-bay-filters"></script>
<script src="js/HullGeometry.js?v=20261221-hull-geometry"></script>
<script src="js/WallGeometry.js?v=20261221-corridor-union-perimeter"></script>
<script src="js/MapGeometry.js?v=20261221-polygon-containment"></script>
<script src="js/AuxiliaryStructures.js?v=20261221-auxiliary-structures"></script>
<script src="js/CorridorGeometry.js?v=20261221-corridor-geometry-fix1"></script>
<script src="js/SpatialIndex.js?v=20261221-spatial-index"></script>
<script src="js/RoomPlacement.js?v=20261221-room-placement"></script>
<script src="js/DoorGeometry.js?v=20261221-door-geometry"></script>
<script src="js/MapPacker.js?v=20261221-corridor-connectivity"></script>
<script src="js/LayoutGeneration.js?v=20261221-layout-generation"></script>
<script src="js/FrameConfiguration.js?v=20261221-frame-configuration"></script>
<script src="js/LayoutGeometry.js?v=20261221-power-core-doorway"></script>
<script src="js/MapRenderer.js?v=20261221-optional-room-furniture"></script>
<script src="js/MapNavigation.js?v=20261221-map-navigation"></script>
<script src="js/MapExport.js?v=20261221-map-export"></script>
<script src="js/MapFoundryExport.js?v=20261221-foundry-validation-report"></script>
<script src="js/MapController.js?v=20261221-room-legend-color-match"></script>
<script src="js/app.js?v=20261221-init-retry"></script>
</body>
</html>