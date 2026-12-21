const LayoutStrategies = {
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
            // A central gathering hall intersects the spine and forms a
            // four-way node; the spine remains the primary corridor.
            const hubH = Math.min(4 * gridScale, Math.max(2 * gridScale, Math.floor(usableHeight * 0.22)));
            const hubY = usableTop + Math.floor((usableHeight - hubH) / 2);
            corridors.push({
                x: frame.x + gridScale,
                y: hubY,
                w: frame.w - 2 * gridScale,
                h: hubH
            });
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
