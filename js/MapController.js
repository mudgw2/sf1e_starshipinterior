const MapController = {
    componentsData: null,
    layoutsData: null,
    isInitialized: false,
    lastMapData: null,
    activeDeck: 1,
    layoutSeed: 0x51A7F1,
    layoutRevision: 0,
    mapZoom: 1,
    minMapZoom: 0.25,
    maxMapZoom: 2.5,

    isDragging: false,
    startX: 0, startY: 0,
    scrollLeft: 0, scrollTop: 0,

    bayDeckAffinity: {
        bridge: 1, crew_quarters: 1, mess_hall: 1, computer_core: 1,
        guest_quarters: 1, passenger_seating: 1, medical_bay: 1, cloning_pod: 1,
        armory: 1, brig: 1, conference_rooms: 1,
        recreation_suite_gym: 1, recreation_suite_lounge: 1, recreation_suite_trivid: 1,
        science_lab: 1, arcane_laboratory: 1, drift_laboratory: 1, dimensional_analyzer: 1,
        magic_workshop: 1, tech_workshop: 1, splicing_lab: 1, synthesis_bay: 1,
        escape_pods: 1, life_boats: 1, teleporter_pad: 1, sealed_environment: 1, vault: 1,
        power_core: 2, engineering: 2, power_core_housing: 2, thrusters_primer: 2,
        cargo_hold: 2, smuggling_compartment: 2,
        hangar_bay: 2, shuttle_bay: 2, vehicle_bay: 2, launch_tube: 2,
        mining_equipment: 2, line_thrower: 2, recycling_system: 2
    },

    init: async function() {
        if (this.isInitialized) return;

        try {
            const configuration = await ConfigDataLoader.load({
                scriptPattern: /(?:^|\/)MapController\.js(?:\?|$)/i,
                baseFrames: window.baseFramesData || [],
                validator: ConfigValidator
            });
            this.componentsData = configuration.components;
            this.layoutsData = configuration.layouts;

            this.populateLayoutSelection();
            this.populateBaySelection();
            this.bindPanEvents();
            this.bindExport();
            this.bindMapNavigation();
            this.bindPresentationControls();
            this.bindMapInfoControls();
            this.bindStatBlockParser();
            this.bindDeckControls();
            this.bindRegenerateControl();
            this.isInitialized = true;
        } catch (error) {
            const container = document.getElementById('expansionBaysContainer');
            if (container) {
                container.replaceChildren();
                const message = document.createElement('div');
                message.className = 'bay-load-error';
                message.textContent = 'Expansion bay components could not be loaded: ' + error.message;
                container.appendChild(message);
            }
            throw error;
        }
    },

    populateLayoutSelection: function() {
        const $select = $('#layoutArchetype');
        if (!$select.length || !this.layoutsData) return;
        const mappings = { linear_symmetrical: 'linear', cross_shaped: 'compact', linear_narrow: 'linear_narrow', freighter_zoning: 'freighter_zoning', radial_hub: 'radial_hub' };
        $select.empty();
        Object.entries(this.layoutsData).forEach(([key, layout]) => {
            $('<option>').val(mappings[key] || 'linear').text(layout.name || key).appendTo($select);
        });
        $select.prop('selectedIndex', 0);
    },

    isShowHullEnabled: function() {
        const $chk = $('#chkShowHull');
        return $chk.length ? $chk.is(':checked') : true;
    },

    isShowGridEnabled: function() {
        const $chk = $('#chkShowGrid');
        return $chk.length ? $chk.is(':checked') : true;
    },

    isShowRoomLabelsEnabled: function() {
        const $chk = $('#chkShowRoomLabels');
        return $chk.length ? $chk.is(':checked') : true;
    },

    bindPresentationControls: function() {
        $(document).off('change.mapPresentation', '#chkShowHull, #chkShowGrid, #chkShowRoomLabels')
            .on('change.mapPresentation', '#chkShowHull, #chkShowGrid, #chkShowRoomLabels', () => this.renderPresentation());
    },

    bindMapInfoControls: function() {
        const dialog = document.getElementById('mapInfoDialog');
        if (!dialog) return;
        $(document).off('click.mapInfo', '#btnMapInfo').on('click.mapInfo', '#btnMapInfo', () => {
            if (typeof dialog.showModal === 'function') dialog.showModal();
            else dialog.setAttribute('open', '');
        });
        $(document).off('click.mapInfo', '#btnCloseMapInfo').on('click.mapInfo', '#btnCloseMapInfo', () => {
            if (typeof dialog.close === 'function') dialog.close();
            else dialog.removeAttribute('open');
        });
        dialog.addEventListener('click', event => {
            if (event.target === dialog && typeof dialog.close === 'function') dialog.close();
        });
    },

    bindPanEvents: function() {
        return MapNavigation.bindPanEvents(this);
    },
    bindExport: function() {
        $(document).off('click', '#btnExportPNG').on('click', '#btnExportPNG', () => this.exportPNG());
        $(document).off('click', '#btnExportFoundry').on('click', '#btnExportFoundry', () => MapFoundryExport.exportScene(this));
        // Generate Map is bound by app.js before asynchronous initialization so
        // it can wait for data loading and report errors instead of silently failing.
    },

    bindMapNavigation: function() {
        return MapNavigation.bindMapNavigation(this);
    },
    clampMapZoom: function(zoom) {
        return MapNavigation.clampMapZoom(this, zoom);
    },
    setMapZoom: function(zoom, updateLabel = true) {
        return MapNavigation.setMapZoom(this, zoom, updateLabel);
    },
    fitMapToViewport: function() {
        return MapNavigation.fitMapToViewport(this);
    },
    bindRegenerateControl: function() {
        $(document).off('click', '#btnRegenerateLayout').on('click', '#btnRegenerateLayout', () => {
            this.layoutRevision++;
            this.layoutSeed = (Math.imul(this.layoutRevision, 0x45d9f3b) ^ Date.now()) >>> 0;
            this.renderMap();
            const $button = $('#btnRegenerateLayout');
            const original = $button.data('original-label') || $button.html();
            $button.data('original-label', original).attr('aria-label', 'Layout regenerated');
            $button.addClass('btn-info').removeClass('btn-outline-info');
            window.clearTimeout(this._regenerateFeedbackTimer);
            this._regenerateFeedbackTimer = window.setTimeout(() => {
                $button.removeClass('btn-info').addClass('btn-outline-info').attr('aria-label', 'Regenerate layout');
            }, 900);
        });
    },

    bindStatBlockParser: function() {
        $(document).off('click', '#btnParseStatBlock').on('click', '#btnParseStatBlock', () => this.parseStatBlock());
    },

    bindDeckControls: function() {
        $(document).off('click', '.deck-tab').on('click', '.deck-tab', (e) => {
            const deck = parseInt($(e.currentTarget).data('deck'), 10) || 1;
            this.activeDeck = deck;
            $('.deck-tab').removeClass('active');
            $(e.currentTarget).addClass('active');
            this.renderMap();
        });
    },

    parseStatBlock: function() {
        const input = ($('#statBlockInput').val() || '').trim();
        if (!input) {
            alert('Paste a Starfinder starship stat Block first.');
            return;
        }

        const parsed = StatBlockParser.parse(input, this.componentsData?.expansion_bays || {});
        if (parsed.name) $('#shipName').val(parsed.name);

        if (parsed.frameName) {
            const $select = $('#shipFrame');
            const frameName = parsed.frameName.toLowerCase();
            let matched = false;
            $select.find('option').each(function() {
                const label = $(this).text().toLowerCase();
                const value = ($(this).val() || '').toLowerCase();
                if (label.includes(frameName) || value === frameName.replace(/\s+/g, '_') ||
                    value.startsWith(frameName.split(/\s+/)[0])) {
                    $select.val($(this).val());
                    matched = true;
                    return false;
                }
            });
            if (!matched) {
                const firstWord = frameName.split(/\s+/)[0];
                $select.find('option').each(function() {
                    if ($(this).text().toLowerCase().includes(firstWord) ||
                        ($(this).val() || '').toLowerCase().includes(firstWord)) {
                        $select.val($(this).val());
                        return false;
                    }
                });
            }
        }

        if (parsed.crewQuartersTier && $('#crewQuarters').length) {
            $('#crewQuarters').val(parsed.crewQuartersTier);
        }

        $('#expansionBaysContainer input.room-qty').val(0);
        Object.entries(parsed.bayQuantities).forEach(([key, quantity]) => {
            const $input = $('#bay_' + key);
            if ($input.length) $input.val(quantity);
        });

        if (parsed.complement !== null) {
            if (/passenger|guest|refugee|troop/i.test(parsed.bayText || input)) {
                const $guestQuarters = $('#bay_guest_quarters');
                if ($guestQuarters.length && (parseInt($guestQuarters.val(), 10) || 0) === 0) {
                    $guestQuarters.val(1);
                }
            }
            this._parsedComplement = parsed.complement;
        }

        this.renderMap();
    },

    exportPNG: function() {
        return MapExport.exportPNG(this);
    },

    exportFoundry: function() {
        return MapFoundryExport.exportScene(this);
    },

    crewQuartersGrid: function(maxCrew, size, tier) {
        return FrameConfiguration.crewQuartersGrid(maxCrew, size, tier, {
            normalizeKey: MapGeometry.normalizeKey.bind(MapGeometry)
        });
    },

    getFrameConfig: function(frameKey) {
        return FrameConfiguration.getFrameConfig(frameKey, {
            baseFrames: window.baseFramesData || [],
            componentFrames: this.componentsData?.frames || {},
            normalizeKey: MapGeometry.normalizeKey.bind(MapGeometry),
            getFrameFamily: MapGeometry.getFrameFamily.bind(MapGeometry)
        });
    },

    populateBaySelection: function() {
        const $container = $('#expansionBaysContainer');
        if (!$container.length) return;
        const bays = this.componentsData?.expansion_bays;
        if (!bays || !Object.keys(bays).length) {
            $container.empty().append(
                $('<div>').addClass('bay-load-error').text('No expansion bay definitions are available in data/components.json.')
            );
            return;
        }
        $container.empty();
        Object.keys(bays).sort((a, b) => String(bays[a].name || a).localeCompare(String(bays[b].name || b)))
            .forEach(key => {
                const bay = bays[key];
                const minGrid = bay.min_grid || [2, 2];
                const costSlots = bay.bays_required || 1;
                const category = BayCatalog.categoryFor(key);
                const $div = $('<div>').addClass('bay-option mb-2 d-flex align-items-center justify-content-between pe-2')
                    .attr({ 'data-bay-key': key, 'data-category': category, 'data-search': (key + ' ' + (bay.name || key)).toLowerCase() });
                const $left = $('<div>').addClass('d-flex align-items-center flex-grow-1');
                const $num = $('<input>').addClass('form-control form-control-sm room-qty ms-1').attr({
                    type: 'number', min: 0, max: 99, value: 0, id: 'bay_' + key,
                    'data-key': key, 'data-cost': costSlots
                }).css({ width: '65px' });
                const $label = $('<label>').addClass('form-check-label text-light ms-2 text-truncate')
                    .attr('for', 'bay_' + key).text(`${bay.name || key} (${minGrid[0]}×${minGrid[1]})`);
                $left.append($num, $label);
                $div.append($left, $('<span>').addClass('badge bg-secondary ms-2').text(`${costSlots} ${costSlots > 1 ? 'Slots' : 'Slot'}`));
                $container.append($div);
            });
        const applyFilters = () => {
            const query = $('#baySearch').val() || '';
            const category = $('#bayCategory').val() || 'all';
            $container.find('.bay-option').each(function() {
                const key = $(this).attr('data-bay-key');
                const definition = bays[key];
                $(this).toggle(BayCatalog.matches(key, definition, query, category));
            });
        };
        $('#baySearch').off('input.bayFilter').on('input.bayFilter', applyFilters);
        $('#bayCategory').off('change.bayFilter').on('change.bayFilter', applyFilters);
        this._applyBayFilters = applyFilters;
        applyFilters();
        $container.off('change.roomQty').on('change.roomQty', 'input.room-qty', () => this.renderMap());
    },

    buildLayoutData: function(frameKey, selectedBayKeys, canvasWidth, archetype, deck, crewQuartersTier, optionalRoomKeys = []) {
        return LayoutGeometry.buildLayoutData(
            frameKey, selectedBayKeys, canvasWidth, archetype, deck, crewQuartersTier,
            optionalRoomKeys,
            {
                getFrameConfig: this.getFrameConfig.bind(this),
                componentsData: this.componentsData,
                activeDeck: this.activeDeck,
                bayDeckAffinity: this.bayDeckAffinity,
                crewQuartersGrid: this.crewQuartersGrid.bind(this),
                layoutSeed: this.layoutSeed,
                layoutRevision: this.layoutRevision,
                showHull: this.isShowHullEnabled(),
                shipName: $('#shipName').val() || frameKey,
                MapGeometry,
                MapPacker
            }
        );
    },

    updateDeckUI: function(frameConfig) {
        const $tabs = $('#deckTabs');
        if (!$tabs.length) return;
        if (frameConfig.multiDeck) {
            $tabs.removeClass('d-none');
            $tabs.find('.deck-tab').removeClass('active');
            $tabs.find(`.deck-tab[data-deck="${this.activeDeck}"]`).addClass('active');
        } else {
            $tabs.addClass('d-none');
            this.activeDeck = 1;
        }
    },

    renderMap: function() {
        if (this._isRendering) return;
        const $canvas = $('#mapCanvas');
        if (!$canvas.length) return;

        this._isRendering = true;
        const now = () => (window.performance && typeof window.performance.now === 'function'
            ? window.performance.now() : Date.now());
        const generationStartedAt = now();
        try {
        if (!this.componentsData || !this.layoutsData) {
            $canvas.empty().append($('<div>').addClass('p-4 text-warning').text('Map data could not be loaded. Check data/components.json and data/layouts.json, then reload.'));
            return;
        }

        const canvasWidth = $canvas.innerWidth() || 800;
        const selectedFrame = $('#shipFrame').val() || 'explorer';
        const frameConfig = this.getFrameConfig(selectedFrame);
        const archetype = $('#layoutArchetype').val() || 'linear';
        const crewQuartersTier = $('#crewQuarters').val() || 'good';

        this.updateDeckUI(frameConfig);

        const $container = $('#expansionBaysContainer');
        const $numbers = $container.find('input.room-qty');

        const bayEntries = [];
        $numbers.each(function() {
            bayEntries.push({
                key: $(this).attr('data-key'),
                quantity: $(this).val() === '' ? 0 : Number($(this).val()),
                cost: Number($(this).attr('data-cost'))
            });
        });

        const bayCheck = GenerationConstraints.validateBaySelection(frameConfig.maxBays, bayEntries);
        const $capacity = $('#bayCapacityStatus');
        if (!bayCheck.valid) {
            $capacity.text('Capacity invalid: ' + bayCheck.usedSlots + ' / ' + frameConfig.maxBays + ' slots')
                .removeClass('text-info text-muted').addClass('text-danger');
            this.showGenerationToast('danger', 'Expansion bay capacity exceeded: ' + bayCheck.errors.join(' '), 9000);
            return;
        }

        const selectedBays = bayCheck.selectedKeys;
        const geometryEntries = bayEntries.filter(entry => entry.quantity > 0);
        const geometryCheck = GenerationConstraints.validateBayGeometry(
            frameConfig, geometryEntries, archetype, this.componentsData.expansion_bays
        );
        if (!geometryCheck.valid) {
            const message = 'Room dimensions exceed this frame: ' + geometryCheck.errors.join(' ');
            $capacity.text('Geometry invalid').removeClass('text-info text-muted').addClass('text-danger');
            this.showGenerationToast('danger', message, 9000);
            return;
        }
        const available = frameConfig.maxBays === 999 ? '∞' : bayCheck.remainingSlots;
        $capacity.text('Available Bays: ' + available)
            .removeClass('text-danger text-muted').addClass('text-info');

        const mapData = LayoutGeneration.generate({
            buildLayoutData: (...args) => this.buildLayoutData(...args),
            buildArgs: [selectedFrame, selectedBays, canvasWidth, archetype, this.activeDeck, crewQuartersTier,
                $('#optionalRoomsContainer input[type="checkbox"]:checked').map(function() { return this.value; }).get()],
            repairLayout: data => MapPacker.repairLayout(data, MapGeometry.buildWalls.bind(MapGeometry)),
            validateLayout: data => MapPacker.validateLayout(data),
            now
        });
        this.lastMapData = mapData;

        phaseStartedAt = now();
        const renderCanvas = MapRenderer.renderToCanvas(mapData, {
            showHull: this.isShowHullEnabled(),
            showGrid: this.isShowGridEnabled(),
            showLabels: this.isShowRoomLabelsEnabled()
        });
        $canvas.empty();
        const $wrap = $('<div>').addClass('map-render-wrapper').css({
            position: 'relative',
            width: (mapData.canvasDimensions.width * this.mapZoom) + 'px',
            height: (mapData.canvasDimensions.height * this.mapZoom) + 'px',
            minHeight: '100%'
        });
        $(renderCanvas).css({ transform: `scale(${this.mapZoom})`, transformOrigin: 'top left' });
        $wrap.append(renderCanvas);
        $canvas.append($wrap);
        this.setMapZoom(this.mapZoom);

        this.updateRoomLegend(mapData);
        mapData.generationStats.renderMs = now() - phaseStartedAt;
        mapData.generationStats.totalMs = now() - generationStartedAt;
        this.updateMapInfo(mapData);
        this.updateGenerationDiagnostics(mapData);
        } catch (error) {
            console.error('Ship map rendering failed:', error);
            const message = 'Map generation failed: ' + (error.message || 'unknown rendering error');
            this.showGenerationToast('danger', message, 9000);
            $canvas.empty().append($('<div>').addClass('p-4 text-danger').text(message));
        } finally {
            this._isRendering = false;
        }
    },


    renderPresentation: function() {
        if (this._isRendering || !this.lastMapData) return;
        const $canvas = $('#mapCanvas');
        if (!$canvas.length) return;

        this._isRendering = true;
        try {
            const showHull = this.isShowHullEnabled();
            const renderCanvas = MapRenderer.renderToCanvas(this.lastMapData, {
                showHull,
                showGrid: this.isShowGridEnabled(),
                showLabels: this.isShowRoomLabelsEnabled()
            });
            const dimensions = this.lastMapData.canvasDimensions;
            const $wrap = $('<div>').addClass('map-render-wrapper').css({
                position: 'relative',
                width: (dimensions.width * this.mapZoom) + 'px',
                height: (dimensions.height * this.mapZoom) + 'px',
                minHeight: '100%'
            });
            $(renderCanvas).css({
                transform: `scale(${this.mapZoom})`,
                transformOrigin: 'top left'
            });
            $wrap.append(renderCanvas);
            $canvas.empty().append($wrap);
            this.setMapZoom(this.mapZoom);
        } catch (error) {
            console.error('Ship map presentation update failed:', error);
            this.showGenerationToast('danger', 'Map display update failed: ' + (error.message || 'unknown error'), 9000);
        } finally {
            this._isRendering = false;
        }
    },

    showGenerationToast: function(type, message, duration) {
        const container = document.getElementById('generationToastContainer');
        if (!container) return;

        container.querySelectorAll('.toast').forEach(toast => {
            window.clearTimeout(toast._hideTimer);
            toast.remove();
        });

        const toast = document.createElement('div');
        toast.className = 'toast align-items-center text-bg-' + type + ' border-0';
        toast.setAttribute('role', type === 'danger' ? 'alert' : 'status');
        toast.setAttribute('aria-live', type === 'danger' ? 'assertive' : 'polite');
        toast.setAttribute('aria-atomic', 'true');
        toast.innerHTML = '<div class="d-flex"><div class="toast-body"></div><button type="button" class="btn-close btn-close-white me-2 m-auto" aria-label="Close"></button></div>';
        toast.querySelector('.toast-body').textContent = message;
        toast.querySelector('.btn-close').addEventListener('click', () => {
            window.clearTimeout(toast._hideTimer);
            toast.remove();
        });
        container.appendChild(toast);
        requestAnimationFrame(() => toast.classList.add('show'));
        toast._hideTimer = window.setTimeout(() => {
            toast.classList.remove('show');
            window.setTimeout(() => toast.remove(), 200);
        }, duration || (type === 'danger' ? 9000 : type === 'warning' ? 7000 : 4000));
    },

    updateMapInfo: function(mapData) {
        const panel = document.getElementById('mapInfoPanel');
        if (!panel || !mapData) return;

        const dimensions = mapData.canvasDimensions || {};
        const scale = Number(mapData.gridScale) || 32;
        const stats = mapData.generationStats || {};
        const currentDeck = Number(mapData.currentDeck) || 1;
        const totalDecks = Number(mapData.totalDecks) || 1;
        const rows = Math.max(0, Math.ceil((Number(dimensions.height) || 0) / scale));
        const columns = Math.max(0, Math.ceil((Number(dimensions.width) || 0) / scale));
        const values = {
            mapPixels: (Math.round(dimensions.width || 0)) + ' × ' + (Math.round(dimensions.height || 0)) + ' px',
            gridSize: columns + ' × ' + rows + ' squares (' + scale + ' px)',
            activeDeck: totalDecks > 1 ? currentDeck + ' / ' + totalDecks : 'Single deck',
            roomCount: Number(stats.roomCount ?? (mapData.rooms || []).length),
            corridorCount: Number(stats.corridorCount ?? (mapData.corridors || []).length),
            wallCount: Number(stats.wallCount ?? (mapData.walls || []).length),
            generationTime: Number.isFinite(Number(stats.totalMs)) ? Math.round(Number(stats.totalMs)) + ' ms' : '—',
            layoutTime: Number.isFinite(Number(stats.layoutMs)) ? Math.round(Number(stats.layoutMs)) + ' ms' : '—',
            repairTime: Number.isFinite(Number(stats.repairMs)) ? Math.round(Number(stats.repairMs)) + ' ms' : '—',
            validationTime: Number.isFinite(Number(stats.validationMs)) ? Math.round(Number(stats.validationMs)) + ' ms' : '—',
            renderTime: Number.isFinite(Number(stats.renderMs)) ? Math.round(Number(stats.renderMs)) + ' ms' : '—'
        };

        Object.entries(values).forEach(([key, value]) => {
            const target = panel.querySelector('[data-map-info="' + key + '"]');
            if (target) target.textContent = String(value);
        });

    },

    updateGenerationDiagnostics: function(mapData) {
        const issues = [
            ...(mapData.placementFailures || []).map(room => room.label + ': could not be placed.'),
            ...(mapData.autoRepair?.unfixable || []),
            ...(mapData.validation?.errors || [])
        ];
        // Routine collision-avoidance repositioning is expected during packing.
        const warnings = [
            ...(mapData.autoRepair?.corrected || []).filter(message =>
                !/: repositioned to fit without overlapping\.$/i.test(String(message))
            ),
            ...(mapData.validation?.warnings || [])
        ];

        const type = issues.length ? 'danger' : warnings.length ? 'warning' : 'success';
        const message = issues.length
            ? 'Layout needs attention: ' + issues.join(' ')
            : warnings.length
                ? 'Layout generated with notes: ' + warnings.join(' ')
                : 'Layout validated: ' + (mapData.rooms || []).length + ' rooms placed; no geometry errors detected.';
        const stats = mapData.generationStats;
        const summary = stats
            ? ' (' + Math.round(stats.totalMs) + ' ms; ' + stats.corridorCount + ' corridors; ' + stats.wallCount + ' walls).'
            : '';

        this.showGenerationToast(type, message + summary);
    },
    repairLayout: function(mapData) {
        return MapPacker.repairLayout(mapData, MapGeometry.buildWalls.bind(MapGeometry));
    },

    validateLayout: function(mapData) {
        return MapPacker.validateLayout(mapData);
    },

    updateRoomLegend: function(mapData) {
        const $leg = $('#roomLegend');
        if (!$leg.length) return;
        const seen = new Map();
        (mapData.rooms || []).forEach(r => {
            const key = MapGeometry.normalizeKey(r.key);
            if (seen.has(key)) return;
            const colors = MapRenderer.getRoomColor(key);
            seen.set(key, {
                label: r.label || key,
                floor: colors.floor || '#0c4a6e',
                fill: colors.fill || 'rgba(56,189,248,0.12)'
            });
        });
        $leg.empty();
        if (!seen.size) return;
        seen.forEach(info => {
            // Paint the swatch using the same floor + translucent overlay
            // sequence as MapRenderer.renderToCanvas(), rather than showing
            // only the translucent overlay color.
            const swatch = $('<canvas>').attr({ width: 24, height: 24 }).css({
                display: 'inline-block',
                width: '12px',
                height: '12px',
                borderRadius: '2px',
                border: '1px solid #1e293b',
                marginRight: '4px',
                verticalAlign: 'middle'
            });
            const swatchContext = swatch[0].getContext('2d');
            swatchContext.fillStyle = '#0f172a';
            swatchContext.fillRect(0, 0, 24, 24);
            swatchContext.globalAlpha = 0.55;
            swatchContext.fillStyle = info.floor;
            swatchContext.fillRect(0, 0, 24, 24);
            swatchContext.globalAlpha = 1;
            swatchContext.fillStyle = info.fill;
            swatchContext.fillRect(0, 0, 24, 24);
            const item = $('<span>').addClass('d-inline-flex align-items-center me-2 mb-1 text-light')
                .append(swatch)
                .append($('<span>').text(info.label).css({ fontSize: '11px' }));
            $leg.append(item);
        });
    }
};