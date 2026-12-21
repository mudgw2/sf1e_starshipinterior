const LayoutGeometry = {
    optionalRoomDefinitions: {
        galley: { label: 'GALLEY', width: 2, length: 2 },
        mess_hall: { label: 'MESS HALL', width: 2, length: 2 },
        captains_quarters: { label: "CAPTAIN'S QUARTERS", width: 2, length: 4 },
        officer_quarters: { label: 'OFFICER QUARTERS', width: 2, length: 4 },
        washroom: { label: 'WASHROOM', width: 2, length: 2 },
        utility_room: { label: 'UTILITY ROOM', width: 2, length: 2 },
        storage_room: { label: 'STORAGE ROOM', width: 2, length: 2 },
        observation_lounge: { label: 'OBSERVATION LOUNGE', width: 2, length: 2 }
    },

    getOptionalRooms: function(selectedKeys, gridScale = 32) {
        if (!Array.isArray(selectedKeys)) return [];
        return [...new Set(selectedKeys)].filter(key => this.optionalRoomDefinitions[key]).map(key => {
            const definition = this.optionalRoomDefinitions[key];
            return {
                key: 'optional_' + key,
                label: definition.label,
                w: definition.width * gridScale,
                h: definition.length * gridScale,
                preferSide: null,
                optional: true
            };
        });
    },

    buildLayoutData: function(frameKey, selectedBayKeys, canvasWidth, archetype, deck, crewQuartersTier, optionalRoomKeys = [], options = {}) {
        // Preserve the previous call signature for any integrations passing options as argument seven.
        if (!Array.isArray(optionalRoomKeys)) {
            options = optionalRoomKeys || options;
            optionalRoomKeys = [];
        }
        const frameConfig = options.getFrameConfig(frameKey);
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

            const bridgeData = options.componentsData?.mandatory_rooms?.bridge || { name: 'Bridge', min_grid: [4, 3] };
            const coreData = options.componentsData?.mandatory_rooms?.power_core || { name: 'Power Core', min_grid: [4, 3] };

            const mDeck = frameConfig.multiDeck;
            const curDeck = mDeck ? (deck || options.activeDeck || 1) : 1;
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
                corridorH = Math.max(1, coreY - corridorY);
            } else if (showBridge) {
                corridorY = bridgeY + bridgeH;
                corridorH = Math.max(gridScale, fY + frameH - gridScale - corridorY);
            } else {
                corridorY = fY + gridScale;
                corridorH = Math.max(1, coreY - corridorY);
            }

            let corridors = [{ x: corridorX, y: corridorY, w: corridorW, h: corridorH }];

            if (archetype === 'radial_hub') {
                // Sample 3: central communal hub with four-way circulation.
                // The main spine passes through a broad midship hub; lateral
                // spokes connect the hub to both room wings.
                const hubH = Math.min(4 * gridScale, Math.max(2 * gridScale, Math.floor(corridorH * 0.22)));
                const hubY = corridorY + Math.floor((corridorH - hubH) / 2);
                corridors.push({
                    x: fX + gridScale, y: hubY,
                    w: frameW - 2 * gridScale, h: hubH
                });
                const spokeW = gridScale;
                const spokeH = Math.max(gridScale, Math.floor(corridorH * 0.16));
                corridors.push({
                    x: fX + 2 * gridScale, y: hubY - spokeH,
                    w: spokeW, h: spokeH
                });
                corridors.push({
                    x: fX + frameW - 3 * gridScale, y: hubY + hubH,
                    w: spokeW, h: spokeH
                });
            }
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

            corridors = options.MapPacker.normalizeCorridors(corridors);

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
                        x: corridorX + corridorW / 2 - 12,
                        y: coreY - 6,
                        w: 24, h: 12, orientation: 'horizontal'
                    }
                });
            }

            const cqTier = options.MapGeometry.normalizeKey(crewQuartersTier || options.crewQuartersTier || 'good');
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
                const cq = options.crewQuartersGrid(frameConfig.maxCrew, frameConfig.size, cqTier);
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
            }

            const optionalRooms = curDeck === 1 ? this.getOptionalRooms(optionalRoomKeys, gridScale) : [];
            optionalRooms.forEach(room => {
                toPlace.push({
                    ...room,
                    preferSide: sideToggle ? 'left' : 'right',
                });
                sideToggle = !sideToggle;
            });

            if (Array.isArray(selectedBayKeys)) {
                selectedBayKeys.forEach(rawKey => {
                    const cleanKey = options.MapGeometry.normalizeKey(rawKey);
                    let bayDef = options.componentsData?.expansion_bays?.[cleanKey];
                    if (!bayDef) {
                        const fk = Object.keys(options.componentsData?.expansion_bays || {}).find(k => options.MapGeometry.normalizeKey(k) === cleanKey);
                        if (fk) bayDef = options.componentsData.expansion_bays[fk];
                    }
                    const affinity = options.bayDeckAffinity || {}[cleanKey] || 1;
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
                    const cleanKey = options.MapGeometry.normalizeKey(rawKey);
                    let bayDef = options.componentsData?.expansion_bays?.[cleanKey];
                    if (!bayDef) {
                        const fk = Object.keys(options.componentsData?.expansion_bays || {}).find(k => options.MapGeometry.normalizeKey(k) === cleanKey);
                        if (fk) bayDef = options.componentsData.expansion_bays[fk];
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
            const packed = options.MapPacker.packRooms(
                toPlace, mainCorridor, bounds, Math.floor(gridScale * 0.35), options.layoutSeed, options.layoutRevision, archetype
            );
            const placementFailures = packed.unplacedRooms || [];
            packed.forEach(r => rooms.push(r));
            const connectorCorridors = packed.corridors || [];
            corridors = options.MapPacker.normalizeCorridors(corridors.concat(connectorCorridors));

            const frame = { x: fX, y: fY, w: frameW, h: frameH };
            const walls = options.MapGeometry.buildWalls(rooms, corridors, wallT);
            const { airlocks, airlockChambers, spurs } = options.MapGeometry.buildAirlocks(
                frame, mainCorridor, px, py, frameConfig.size, frameConfig.family, archetype
            );
            const allCorridors = options.MapPacker.normalizeCorridors(corridors.concat(spurs));
            const storageClosets = options.MapGeometry.buildStorageClosets(
                rooms, allCorridors, gridScale, options.layoutSeed, options.layoutRevision
            );
            const weaponMounts = options.MapGeometry.buildWeaponMounts(
                frame, frameConfig.mounts, px, py, frameConfig.size, frameConfig.family, archetype
            );

            return {
                rooms, corridors, allCorridors, walls, airlocks, airlockChambers, storageClosets, weaponMounts,
                placementFailures,
                frame, containerW: cW, cqTier, mDeck, curDeck, totDecks
            };
        };

        let geom = computeGeometry(padX, padY);
        const fittedPad = options.MapGeometry.computeRequiredHullPadding(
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
            showHull: options.showHull,
            hullPad: { x: padX, y: padY },
            canvasDimensions: {
                width: geom.containerW,
                height: geom.frame.y + geom.frame.h + padY + 24
            },
            gridScale, wallT,
            shipName: options.shipName || frameConfig.frameName,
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
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = LayoutGeometry;
}
