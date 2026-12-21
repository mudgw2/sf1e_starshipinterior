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

        // Resolve data relative to the application scripts, not the current URL.
        // This also works when the application is opened through a nested PHP route.
        const controllerScript = Array.from(document.scripts).find(script =>
            /(?:^|\/)MapController\.js(?:\?|$)/i.test(script.src)
        );
        if (!controllerScript) {
            throw new Error('MapController.js could not determine the application data directory.');
        }
        const dataRoot = new URL('../data/', controllerScript.src);

        const loadJSON = async (filename) => {
            const url = new URL(filename, dataRoot);
            const response = await fetch(url.href, { cache: 'no-store', credentials: 'same-origin' });
            if (!response.ok) {
                throw new Error(`Could not load ${filename} (HTTP ${response.status}). Check the data directory and web-server permissions.`);
            }
            try {
                return await response.json();
            } catch (error) {
                throw new Error(`${filename} is not valid JSON: ${error.message}`);
            }
        };

        try {
            this.componentsData = await loadJSON('components.json');
            this.layoutsData = await loadJSON('layouts.json');

            const configErrors = ConfigValidator.validate(window.baseFramesData || [], this.componentsData, this.layoutsData);
            if (configErrors.length) {
                throw new Error('Configuration validation failed:\\n' + configErrors.map(message => '• ' + message).join('\\n'));
            }

            if (!this.componentsData || !this.componentsData.mandatory_rooms ||
                !this.componentsData.expansion_bays ||
                !Object.keys(this.componentsData.expansion_bays).length) {
                throw new Error('components.json has no expansion_bays component definitions.');
            }
            if (!this.layoutsData || !Object.keys(this.layoutsData).length) {
                throw new Error('layouts.json did not load or contains no layout definitions.');
            }

            this.populateLayoutSelection();
            this.populateBaySelection();
            this.bindPanEvents();
            this.bindExport();
            this.bindMapNavigation();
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
        const mappings = { linear_symmetrical: 'linear', cross_shaped: 'compact', linear_narrow: 'linear_narrow' };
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

    bindPanEvents: function() {
        const $canvas = $('#mapCanvas');
        if (!$canvas.length) return;
        $canvas.css({ cursor: 'grab', overflow: 'auto', userSelect: 'none' });
        $canvas.off('mousedown');
        $(document).off('mousemove.mapPan mouseup.mapPan');
        $canvas.on('mousedown', (e) => {
            if ($(e.target).closest('button,select,input').length) return;
            this.isDragging = true;
            $canvas.css('cursor', 'grabbing');
            this.startX = e.clientX; this.startY = e.clientY;
            this.scrollLeft = $canvas.scrollLeft(); this.scrollTop = $canvas.scrollTop();
        });
        $(document).on('mousemove.mapPan', (e) => {
            if (!this.isDragging) return;
            e.preventDefault();
            $canvas.scrollLeft(this.scrollLeft - (e.clientX - this.startX));
            $canvas.scrollTop(this.scrollTop - (e.clientY - this.startY));
        });
        $(document).on('mouseup.mapPan', () => {
            if (this.isDragging) { this.isDragging = false; $canvas.css('cursor', 'grab'); }
        });
    },

    bindExport: function() {
        $(document).off('click', '#btnExportPNG').on('click', '#btnExportPNG', () => this.exportPNG());
        // Generate Map is bound by app.js before asynchronous initialization so
        // it can wait for data loading and report errors instead of silently failing.
    },

    bindMapNavigation: function() {
        $(document).off('click', '#btnMapZoomIn').on('click', '#btnMapZoomIn', () => this.setMapZoom(this.mapZoom + 0.15));
        $(document).off('click', '#btnMapZoomOut').on('click', '#btnMapZoomOut', () => this.setMapZoom(this.mapZoom - 0.15));
        $(document).off('click', '#mapZoomLevel').on('click', '#mapZoomLevel', () => this.setMapZoom(1));
        $(document).off('click', '#btnMapZoomReset').on('click', '#btnMapZoomReset', () => this.setMapZoom(1));
        $(document).off('click', '#btnMapFit').on('click', '#btnMapFit', () => this.fitMapToViewport());

        const $viewport = $('#mapCanvas');
        $viewport.off('wheel.mapZoom').on('wheel.mapZoom', (e) => {
            const original = e.originalEvent;
            if (!original || !(original.ctrlKey || original.metaKey)) return;
            e.preventDefault();
            const oldZoom = this.mapZoom;
            const nextZoom = this.clampMapZoom(oldZoom + (original.deltaY < 0 ? 0.1 : -0.1));
            if (nextZoom === oldZoom) return;
            const rect = $viewport[0].getBoundingClientRect();
            const px = original.clientX - rect.left + $viewport.scrollLeft();
            const py = original.clientY - rect.top + $viewport.scrollTop();
            const ratio = nextZoom / oldZoom;
            this.setMapZoom(nextZoom, false);
            $viewport.scrollLeft(Math.max(0, px * ratio - (original.clientX - rect.left)));
            $viewport.scrollTop(Math.max(0, py * ratio - (original.clientY - rect.top)));
        });
    },

    clampMapZoom: function(zoom) {
        return Math.max(this.minMapZoom, Math.min(this.maxMapZoom, Math.round(zoom * 100) / 100));
    },

    setMapZoom: function(zoom, updateLabel = true) {
        this.mapZoom = this.clampMapZoom(zoom);
        const $wrap = $('#mapCanvas .map-render-wrapper');
        if ($wrap.length && this.lastMapData) {
            const width = this.lastMapData.canvasDimensions.width;
            const height = this.lastMapData.canvasDimensions.height;
            $wrap.css({ width: `${width * this.mapZoom}px`, height: `${height * this.mapZoom}px` });
            $wrap.children('canvas').css({
                transform: `scale(${this.mapZoom})`,
                transformOrigin: 'top left'
            });
        }
        if (updateLabel) $('#mapZoomLevel').text(`${Math.round(this.mapZoom * 100)}%`);
        $('#btnMapZoomOut').prop('disabled', this.mapZoom <= this.minMapZoom);
        $('#btnMapZoomIn').prop('disabled', this.mapZoom >= this.maxMapZoom);
    },

    fitMapToViewport: function() {
        if (!this.lastMapData) return;
        const $viewport = $('#mapCanvas');
        const dimensions = this.lastMapData.canvasDimensions;
        const availableWidth = Math.max(1, $viewport.innerWidth() - 12);
        const availableHeight = Math.max(1, $viewport.innerHeight() - 12);
        const fit = Math.min(availableWidth / dimensions.width, availableHeight / dimensions.height, 1);
        this.setMapZoom(this.clampMapZoom(fit));
        $viewport.scrollLeft(0).scrollTop(0);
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
        const text = ($('#statBlockInput').val() || '').trim();
        if (!text) { alert('Paste a Starfinder starship stat Block first.'); return; }

        let name = '';
        const nameLabeled = text.match(/(?:^|\n)\s*(?:STARSHIP\s+)?Name[:\s]+([^\n]+)/i);
        if (nameLabeled) {
            name = nameLabeled[1].replace(/[(\[].*$/, '').trim();
        } else {
            const firstLine = text.split(/\n/).map(l => l.trim()).find(l => l && !/^(TIER|SIZE|SPEED|HP|FRAME)/i.test(l));
            if (firstLine) name = firstLine.replace(/[(\[].*$/, '').replace(/^#+\s*/, '').trim();
        }
        if (name && name.length > 2 && name.length < 60) $('#shipName').val(name);

        let frameName = '';
        const frameMatch = text.match(/(?:Base\s+)?Frame[:\s]+([A-Za-z][A-Za-z0-9 \-']+)/i)
            || text.match(/\b(Interceptor(?:\s+Drone)?|Pioneer|Probe|Racer|Fighter|Heavy Interceptor|Skiff|Shuttle|Courier|Light Freighter|Light Hauler|Science Vessel|Explorer|Medical Ship|Transport|Oma|Destroyer|Mining Ship|Heavy Freighter|Heavy Hauler|Bulk Freighter|Cruiser|Colony Ship|Carrier|Battleship|Supertanker|Dreadnought|Supercarrier|Base Ship|Ultranought)\b/i);
        if (frameMatch) frameName = (frameMatch[1] || frameMatch[0]).trim();

        if (frameName) {
            const $sel = $('#shipFrame');
            let matched = false;
            $sel.find('option').each(function() {
                const t = $(this).text().toLowerCase();
                const v = ($(this).val() || '').toLowerCase();
                const fn = frameName.toLowerCase();
                if (t.includes(fn) || v === fn.replace(/\s+/g, '_') || v.startsWith(fn.split(/\s+/)[0])) {
                    $sel.val($(this).val()); matched = true; return false;
                }
            });
            if (!matched) {
                const fw = frameName.split(/\s+/)[0].toLowerCase();
                $sel.find('option').each(function() {
                    if (($(this).text().toLowerCase()).includes(fw) || ($(this).val() || '').includes(fw)) {
                        $sel.val($(this).val()); return false;
                    }
                });
            }
        }

        if ($('#crewQuarters').length) {
            if (/luxurious\s+crew\s+quarters/i.test(text)) $('#crewQuarters').val('luxurious');
            else if (/good\s+crew\s+quarters/i.test(text)) $('#crewQuarters').val('good');
            else if (/common\s+crew\s+quarters/i.test(text)) $('#crewQuarters').val('common');
        }

        let bayText = '';
        const baySection = text.match(/Expansion\s+Bays?[:\s]*([\s\S]*?)(?=\n\s*(?:Crew|Computer|Defenses|Systems|Weapons|Modifiers|Critical|HP\b|Shields|Speed|Piloting|Tier)\b|$)/i);
        if (baySection) bayText = baySection[1];
        else {
            const single = text.match(/Expansion\s+Bays?[:\s]+([^\n]+)/i);
            if (single) bayText = single[1];
        }

        $('#expansionBaysContainer input.room-qty').val(0);
        if (bayText) {
            const bayDefs = this.componentsData?.expansion_bays || {};
            const tokens = bayText.split(/[,\n]/).map(t => t.trim()).filter(Boolean);
            Object.keys(bayDefs).forEach(key => {
                const bay = bayDefs[key];
                const bayName = (bay.name || key).toLowerCase();
                let total = 0;
                tokens.forEach(tok => {
                    const tl = tok.toLowerCase();
                    if (tl.includes(bayName) || bayName.includes(tl.replace(/\s*[\(×x].*$/, '').trim())) {
                        const qtyM = tok.match(/(?:[\(×x]\s*)(\d+)(?:\s*\))?/) || tok.match(/^(\d+)\s+/);
                        total += qtyM ? parseInt(qtyM[1], 10) : 1;
                    }
                });
                if (total === 0) {
                    const re = new RegExp(bayName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?:\\s*[\\(×x]?\\s*(\\d+))?', 'gi');
                    let m;
                    while ((m = re.exec(bayText)) !== null) total += m[1] ? parseInt(m[1], 10) : 1;
                }
                if (total > 0) {
                    const $input = $('#bay_' + key);
                    if ($input.length) $input.val(total);
                }
            });
        }

        const compMatch = text.match(/Complement[:\s]+(\d+)/i);
        if (compMatch) {
            const complement = parseInt(compMatch[1], 10);
            if (/passenger|guest|refugee|troop/i.test(bayText || text)) {
                const $gq = $('#bay_guest_quarters');
                if ($gq.length && (parseInt($gq.val(), 10) || 0) === 0) {
                    $gq.val(1);
                }
            }
            this._parsedComplement = complement;
        }

        this.renderMap();
    },

    exportPNG: function() {
        if (!this.lastMapData) { alert('Generate a layout first.'); return; }
        try {
            const showHull = this.isShowHullEnabled();
            const exportCanvas = MapRenderer.renderToCanvas(this.lastMapData, { forExport: true, showHull });
            const shipName = ($('#shipName').val() || 'starship')
                .replace(/[^a-zA-Z0-9_\- ]/g, '').trim() || 'starship';
            const filename = shipName.replace(/\s+/g, '_') + '_interior.png';
            const link = document.createElement('a');
            link.download = filename;
            link.href = exportCanvas.toDataURL('image/png');
            document.body.appendChild(link);
            link.click();
            link.remove();
        } catch (err) {
            console.error('PNG export failed:', err);
            alert('The map could not be exported. See the browser console for details.');
        }
    },

    crewQuartersGrid: function(maxCrew, size, tier) {
        if (maxCrew <= 0) return null;
        const normalizedTier = MapGeometry.normalizeKey(tier || 'good');
        let base;
        if (maxCrew <= 2) base = [2, 2];
        else if (maxCrew <= 10) base = [3, 2];
        else if (maxCrew <= 20) base = [4, 3];
        else if (maxCrew <= 50) base = [5, 4];
        else if (maxCrew <= 100) base = [6, 4];
        else base = [8, 5];

        const isNarrowFrame = size === 'Small' || size === 'Medium';
        if (normalizedTier === 'good') {
            return isNarrowFrame
                ? [Math.max(base[0], 3), Math.max(base[1], 3)]
                : [Math.max(base[0], 4), Math.max(base[1], 3)];
        }
        if (normalizedTier === 'luxurious') {
            return isNarrowFrame
                ? [Math.max(base[0], 3), Math.max(base[1], 3)]
                : [Math.max(base[0], 4), Math.max(base[1], 4)];
        }
        return base;
    },

    getFrameConfig: function(frameKey) {
        const matched = (window.baseFramesData || []).find(f => f.name.toLowerCase() === (frameKey || '').toLowerCase());
        let maxBays = matched?.expansionBays ?? 4;
        if (matched?.special && matched.special.includes('Unlimited expansion bays')) maxBays = 999;

        const size = matched?.size || 'Medium';
        const sizeMap = {
            Tiny: { grid_width: 8, grid_length: 12 },
            Small: { grid_width: 10, grid_length: 16 },
            Medium: { grid_width: 12, grid_length: 20 },
            Large: { grid_width: 16, grid_length: 28 },
            Huge: { grid_width: 20, grid_length: 36 },
            Gargantuan: { grid_width: 24, grid_length: 44 },
            Colossal: { grid_width: 32, grid_length: 56 },
            Supercolossal: { grid_width: 40, grid_length: 64 }
        };
        const cleanKey = MapGeometry.normalizeKey(frameKey);
        const gridConfig = this.componentsData?.frames?.[cleanKey] || sizeMap[size] || sizeMap.Medium;
        const family = MapGeometry.getFrameFamily(matched?.name || frameKey, size);
        const multiDeck = ['Huge', 'Gargantuan', 'Colossal', 'Supercolossal'].includes(size);
        const minCrew = matched?.minCrew ?? 0;
        const maxCrew = matched?.maxCrew ?? 0;
        const mounts = matched?.mounts || { forward: [], port: [], starboard: [], aft: [], turret: [] };
        const special = matched?.special || '';
        const isDrone = /no life support|drone frame|no crew quarters/i.test(special) || (minCrew === 0 && maxCrew === 0 && size === 'Tiny');

        return {
            grid_width: gridConfig.grid_width,
            grid_length: gridConfig.grid_length,
            maxBays, size,
            frameName: matched?.name || frameKey,
            family, multiDeck,
            minCrew, maxCrew, mounts, isDrone, special
        };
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
        Object.keys(bays).sort().forEach(key => {
            const bay = bays[key];
            const minGrid = bay.min_grid || [2, 2];
            const costSlots = bay.bays_required || 1;
            const $div = $('<div>').addClass('mb-2 d-flex align-items-center justify-content-between pe-2');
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
        $container.off('change.roomQty').on('change.roomQty', 'input.room-qty', () => this.renderMap());
    },

    buildLayoutData: function(frameKey, selectedBayKeys, canvasWidth, archetype, deck, crewQuartersTier) {
        const frameConfig = this.getFrameConfig(frameKey);
        const gridScale = 32;
        const wallT = 6;
        const frameW = frameConfig.grid_width * gridScale;
        const frameH = frameConfig.grid_length * gridScale;
        let padX = Math.max(96, Math.round(frameW * 0.42));
        let padY = Math.max(100, Math.round(frameH * 0.32));

        const computeGeometry = (px, py) => {
            const cW = Math.max(canvasWidth || 800, frameW + px * 2 + 60);
            const fX = Math.floor((cW - frameW) / 2);
            const fY = py;

            const bridgeData = this.componentsData?.mandatory_rooms?.bridge || { name: 'Bridge', min_grid: [4, 3] };
            const coreData = this.componentsData?.mandatory_rooms?.power_core || { name: 'Power Core', min_grid: [4, 3] };

            const mDeck = frameConfig.multiDeck;
            const curDeck = mDeck ? (deck || this.activeDeck || 1) : 1;
            const totDecks = mDeck ? 2 : 1;

            const showBridge = curDeck === 1;
            const showCore = !mDeck || curDeck === 2;

            const bridgeW = Math.min((bridgeData.min_grid?.[0] || 4) * gridScale, frameW - 2 * gridScale);
            const bridgeH = (bridgeData.min_grid?.[1] || 3) * gridScale;
            const coreW = Math.min((coreData.min_grid?.[0] || 4) * gridScale, frameW - 2 * gridScale);
            const coreH = (coreData.min_grid?.[1] || 3) * gridScale;

            const bridgeX = fX + Math.floor((frameW - bridgeW) / 2);
            const bridgeY = fY + gridScale;
            const coreX = fX + Math.floor((frameW - coreW) / 2);
            const coreY = fY + frameH - coreH - gridScale;

            const corridorW = archetype === 'linear_narrow' ? gridScale : 2 * gridScale;
            const corridorX = fX + Math.floor((frameW - corridorW) / 2);
            let corridorY, corridorH;

            if (showBridge && showCore) {
                corridorY = bridgeY + bridgeH;
                corridorH = Math.max(gridScale, coreY - corridorY);
            } else if (showBridge) {
                corridorY = bridgeY + bridgeH;
                corridorH = Math.max(gridScale, fY + frameH - gridScale - corridorY);
            } else {
                corridorY = fY + gridScale;
                corridorH = Math.max(gridScale, coreY - corridorY);
            }

            const corridors = [{ x: corridorX, y: corridorY, w: corridorW, h: corridorH }];

            if (archetype === 'compact') {
                const crossY = corridorY + Math.floor(corridorH / 2) - gridScale;
                corridors.push({
                    x: fX + gridScale,
                    y: crossY,
                    w: frameW - 2 * gridScale,
                    h: 2 * gridScale
                });
            }
            if (archetype === 'sprawling' && frameW >= 14 * gridScale) {
                const sideW = gridScale;
                const sideInset = 2 * gridScale;
                corridors.push({
                    x: fX + sideInset, y: corridorY + 2 * gridScale,
                    w: sideW, h: corridorH - 4 * gridScale
                });
                corridors.push({
                    x: fX + frameW - sideInset - sideW, y: corridorY + 2 * gridScale,
                    w: sideW, h: corridorH - 4 * gridScale
                });
            }

            const rooms = [];

            if (showBridge) {
                rooms.push({
                    key: 'bridge', label: 'BRIDGE',
                    x: bridgeX, y: bridgeY, w: bridgeW, h: bridgeH,
                    door: {
                        x: corridorX + corridorW / 2 - 10,
                        y: bridgeY + bridgeH - 3,
                        w: 20, h: 6, orientation: 'horizontal'
                    }
                });
            }
            if (showCore) {
                rooms.push({
                    key: 'power_core', label: 'POWER CORE',
                    x: coreX, y: coreY, w: coreW, h: coreH,
                    door: {
                        x: corridorX + corridorW / 2 - 10,
                        y: coreY - 3,
                        w: 20, h: 6, orientation: 'horizontal'
                    }
                });
            }

            const cqTier = MapGeometry.normalizeKey(crewQuartersTier || $('#crewQuarters').val() || 'good');
            const cqLabelMap = {
                common: 'COMMON CREW QUARTERS',
                good: 'GOOD CREW QUARTERS',
                luxurious: 'LUXURIOUS CREW QUARTERS'
            };

            const toPlace = [];
            let sideToggle = true;
            const pushMandatory = (key, label, gw, gh, deckPref, extra = {}) => {
                if (mDeck && deckPref !== curDeck) return;
                toPlace.push({
                    key, label,
                    w: gw * gridScale,
                    h: gh * gridScale,
                    preferSide: sideToggle ? 'left' : 'right',
                    mandatory: true,
                    ...extra
                });
                sideToggle = !sideToggle;
            };

            if (!frameConfig.isDrone) {
                const cq = this.crewQuartersGrid(frameConfig.maxCrew, frameConfig.size, cqTier);
                if (cq && frameConfig.size !== 'Tiny' && frameConfig.maxCrew > 0) {
                    pushMandatory(
                        'crew_quarters',
                        cqLabelMap[cqTier] || 'CREW QUARTERS',
                        cq[0],
                        cq[1],
                        1,
                        { crewQuartersTier: cqTier, preferSide: 'right' }
                    );
                }
                if (['Medium', 'Large', 'Huge', 'Gargantuan', 'Colossal', 'Supercolossal'].includes(frameConfig.size)) {
                    pushMandatory('computer_core', 'COMPUTER CORE', 2, 2, 1);
                }
                if (['Medium', 'Large', 'Huge', 'Gargantuan', 'Colossal', 'Supercolossal'].includes(frameConfig.size)) {
                    pushMandatory('engineering', 'ENGINEERING', 3, 2, 2);
                }
                if (['Large', 'Huge', 'Gargantuan', 'Colossal', 'Supercolossal'].includes(frameConfig.size)) {
                    pushMandatory('mess_hall', 'MESS HALL', 3, 2, 1);
                }
            }

            if (Array.isArray(selectedBayKeys)) {
                selectedBayKeys.forEach(rawKey => {
                    const cleanKey = MapGeometry.normalizeKey(rawKey);
                    let bayDef = this.componentsData?.expansion_bays?.[cleanKey];
                    if (!bayDef) {
                        const fk = Object.keys(this.componentsData?.expansion_bays || {}).find(k => MapGeometry.normalizeKey(k) === cleanKey);
                        if (fk) bayDef = this.componentsData.expansion_bays[fk];
                    }
                    const affinity = this.bayDeckAffinity[cleanKey] || 1;
                    if (mDeck && affinity !== curDeck) return;

                    const dims = bayDef?.min_grid || [2, 2];
                    toPlace.push({
                        key: cleanKey,
                        label: (bayDef?.name || rawKey).toUpperCase(),
                        w: dims[0] * gridScale,
                        h: dims[1] * gridScale,
                        preferSide: sideToggle ? 'left' : 'right'
                    });
                    sideToggle = !sideToggle;
                });
            }

            if (frameConfig.maxBays > 0 && frameConfig.maxBays < 999) {
                let used = 0;
                (selectedBayKeys || []).forEach(rawKey => {
                    const cleanKey = MapGeometry.normalizeKey(rawKey);
                    let bayDef = this.componentsData?.expansion_bays?.[cleanKey];
                    if (!bayDef) {
                        const fk = Object.keys(this.componentsData?.expansion_bays || {}).find(k => MapGeometry.normalizeKey(k) === cleanKey);
                        if (fk) bayDef = this.componentsData.expansion_bays[fk];
                    }
                    used += bayDef?.bays_required || 1;
                });
                const empty = Math.max(0, frameConfig.maxBays - used);
                for (let i = 0; i < empty; i++) {
                    if (mDeck && curDeck !== 2) continue;
                    toPlace.push({
                        key: 'cargo_hold',
                        label: 'CARGO HOLD',
                        w: 3 * gridScale,
                        h: 3 * gridScale,
                        preferSide: sideToggle ? 'left' : 'right'
                    });
                    sideToggle = !sideToggle;
                }
            }

            const innerTop = fY + gridScale;
            const innerBottom = fY + frameH - gridScale;
            const bounds = {
                x: fX + 4,
                y: innerTop,
                w: frameW - 8,
                h: Math.max(gridScale, innerBottom - innerTop)
            };
            const mainCorridor = corridors[0];
            const packed = MapPacker.packRooms(
                toPlace, mainCorridor, bounds, Math.floor(gridScale * 0.35), this.layoutSeed, this.layoutRevision
            );
            const placementFailures = packed.unplacedRooms || [];
            packed.forEach(r => rooms.push(r));

            const frame = { x: fX, y: fY, w: frameW, h: frameH };
            const walls = MapGeometry.buildWalls(rooms, corridors, wallT);
            const { airlocks, airlockChambers, spurs } = MapGeometry.buildAirlocks(
                frame, mainCorridor, px, py, frameConfig.size, frameConfig.family, archetype
            );
            const allCorridors = corridors.concat(spurs);
            const storageClosets = MapGeometry.buildStorageClosets(
                rooms, allCorridors, gridScale, this.layoutSeed, this.layoutRevision
            );
            const weaponMounts = MapGeometry.buildWeaponMounts(
                frame, frameConfig.mounts, px, py, frameConfig.size, frameConfig.family, archetype
            );

            return {
                rooms, corridors, allCorridors, walls, airlocks, airlockChambers, storageClosets, weaponMounts,
                placementFailures,
                frame, containerW: cW, cqTier, mDeck, curDeck, totDecks
            };
        };

        let geom = computeGeometry(padX, padY);
        const fittedPad = MapGeometry.computeRequiredHullPadding(
            geom.frame, geom.allCorridors, geom.rooms,
            frameConfig.size, frameConfig.family, archetype, padX, padY, gridScale
        );
        if (fittedPad.padX !== padX || fittedPad.padY !== padY) {
            padX = fittedPad.padX;
            padY = fittedPad.padY;
            geom = computeGeometry(padX, padY);
        }

        return {
            rooms: geom.rooms,
            placementFailures: geom.placementFailures || [],
            corridors: geom.allCorridors,
            walls: geom.walls,
            airlocks: geom.airlocks,
            airlockChambers: geom.airlockChambers,
            storageClosets: geom.storageClosets,
            weaponMounts: geom.weaponMounts,
            frame: geom.frame,
            showHull: this.isShowHullEnabled(),
            hullPad: { x: padX, y: padY },
            canvasDimensions: {
                width: geom.containerW,
                height: geom.frame.y + geom.frame.h + padY + 24
            },
            gridScale, wallT,
            shipName: $('#shipName').val() || frameConfig.frameName,
            frameName: frameConfig.frameName,
            size: frameConfig.size,
            family: frameConfig.family,
            archetype: archetype || 'linear',
            crewQuartersTier: geom.cqTier,
            multiDeck: geom.mDeck,
            currentDeck: geom.curDeck,
            totalDecks: geom.totDecks,
            minCrew: frameConfig.minCrew,
            maxCrew: frameConfig.maxCrew
        };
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
        const available = frameConfig.maxBays === 999 ? '∞' : bayCheck.remainingSlots;
        $capacity.text('Available Bays: ' + available)
            .removeClass('text-danger text-muted').addClass('text-info');

        let phaseStartedAt = now();
        const mapData = this.buildLayoutData(
            selectedFrame, selectedBays, canvasWidth, archetype, this.activeDeck, crewQuartersTier
        );
        const layoutMs = now() - phaseStartedAt;

        phaseStartedAt = now();
        mapData.autoRepair = MapPacker.repairLayout(mapData, MapGeometry.buildWalls.bind(MapGeometry));
        const repairMs = now() - phaseStartedAt;

        phaseStartedAt = now();
        mapData.validation = MapPacker.validateLayout(mapData);
        const validationMs = now() - phaseStartedAt;
        mapData.generationStats = {
            layoutMs, repairMs, validationMs, renderMs: 0, totalMs: 0,
            roomCount: (mapData.rooms || []).length,
            corridorCount: (mapData.corridors || []).length,
            wallCount: (mapData.walls || []).length,
            placementFailureCount: (mapData.placementFailures || []).length,
            validationErrorCount: (mapData.validation?.errors || []).length,
            validationWarningCount: (mapData.validation?.warnings || []).length
        };
        this.lastMapData = mapData;

        phaseStartedAt = now();
        const renderCanvas = MapRenderer.renderToCanvas(mapData, { showHull: mapData.showHull });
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
            const renderCanvas = MapRenderer.renderToCanvas(this.lastMapData, { showHull });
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
            seen.set(key, { label: r.label || key, border: colors.border, fill: colors.fill });
        });
        $leg.empty();
        if (!seen.size) return;
        seen.forEach(info => {
            const swatch = $('<span>').css({
                display: 'inline-block',
                width: '12px',
                height: '12px',
                borderRadius: '2px',
                border: '2px solid ' + info.border,
                background: info.fill,
                marginRight: '4px',
                verticalAlign: 'middle'
            });
            const item = $('<span>').addClass('d-inline-flex align-items-center me-2 mb-1 text-light')
                .append(swatch)
                .append($('<span>').text(info.label).css({ fontSize: '11px' }));
            $leg.append(item);
        });
    }
};