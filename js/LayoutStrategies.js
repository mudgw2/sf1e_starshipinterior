const LayoutStrategies = {
    getCoreDoorX: function(strategyGeometry, doorWidth = 24) {
        const spine = strategyGeometry?.main;
        if (!spine || !Number.isFinite(spine.x) || !Number.isFinite(spine.w)) {
            throw new Error('Cannot position the Power Core entrance without a valid main circulation spine.');
        }
        return spine.x + spine.w / 2 - doorWidth / 2;
    },

    getCorridors: function(archetype, frame, gridScale, corridorY, corridorH, showBridge, showCore) {
        const width = archetype === 'linear_narrow' ? gridScale : 2 * gridScale;
        const centeredX = frame.x + Math.floor((frame.w - width) / 2);
        const usableTop = corridorY;
        const usableHeight = Math.max(corridorH, 1);
        let main = { x: centeredX, y: usableTop, w: width, h: usableHeight };
        const corridors = [main];

        if (archetype === 'freighter_zoning') {
            // Commercial freighters use an offset circulation spine. This
            // creates a broad cargo/service side and a narrower habitation side.
            const offset = Math.min(gridScale, Math.round(frame.w * 0.06));
            main = { ...main, x: centeredX + offset };
            corridors[0] = main;
        } else if (archetype === 'radial_hub') {
            // The hub itself is a room; circulation approaches it from four
            // directions rather than turning the entire deck into a cross-hall.
            const hubW = Math.min(6 * gridScale, Math.max(4 * gridScale, Math.floor(frame.w * 0.28)));
            const hubH = Math.min(5 * gridScale, Math.max(3 * gridScale, Math.floor(frame.h * 0.16)));
            const hub = {
                x: frame.x + Math.floor((frame.w - hubW) / 2),
                y: frame.y + Math.floor((frame.h - hubH) / 2),
                w: hubW, h: hubH
            };
            const spoke = Math.max(gridScale, Math.round(1.5 * gridScale));
            const centerX = hub.x + hub.w / 2;
            const centerY = hub.y + hub.h / 2;
            corridors.length = 0;
            corridors.push(
                // Keep a continuous north/south access spine for room doors;
                // the hub room visually and functionally occupies its center.
                { x: centerX - spoke / 2, y: usableTop, w: spoke, h: usableHeight },
                { x: frame.x + gridScale, y: centerY - spoke / 2, w: Math.max(gridScale, hub.x - frame.x - gridScale), h: spoke },
                { x: hub.x + hub.w, y: centerY - spoke / 2, w: Math.max(gridScale, frame.x + frame.w - gridScale - hub.x - hub.w), h: spoke }
            );
            return { main: corridors[0], corridors, hub };
        } else if (archetype === 'compact') {
            const crossY = usableTop + Math.floor(usableHeight / 2) - gridScale;
            corridors.push({
                x: frame.x + gridScale,
                y: crossY,
                w: frame.w - 2 * gridScale,
                h: 2 * gridScale
            });
        } else if (archetype === 'sprawling' && frame.w >= 14 * gridScale) {
            corridors.push(
                { x: frame.x + 2 * gridScale, y: usableTop + 2 * gridScale, w: gridScale, h: usableHeight - 4 * gridScale },
                { x: frame.x + frame.w - 3 * gridScale, y: usableTop + 2 * gridScale, w: gridScale, h: usableHeight - 4 * gridScale }
            );
        }

        return { main: corridors[0], corridors };
    }
};

if (typeof module !== 'undefined' && module.exports) module.exports = LayoutStrategies;
