const FrameConfiguration = {
    crewQuartersGrid: function(maxCrew, size, tier, helpers = {}) {
        if (maxCrew <= 0) return null;
        const normalizeKey = helpers.normalizeKey || (value => String(value || '').toLowerCase());
        const normalizedTier = normalizeKey(tier || 'good');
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

    getFrameConfig: function(frameKey, options = {}) {
        const frames = Array.isArray(options.baseFrames) ? options.baseFrames : [];
        const key = String(frameKey || '').toLowerCase();
        const matched = frames.find(frame => String(frame.name || '').toLowerCase() === key);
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
        const normalizeKey = options.normalizeKey || (value => String(value || '').toLowerCase());
        const gridConfig = (options.componentFrames || {})[normalizeKey(frameKey)] || sizeMap[size] || sizeMap.Medium;
        const familyResolver = options.getFrameFamily || (() => 'unknown');
        const family = familyResolver(matched?.name || frameKey, size);
        const multiDeck = ['Huge', 'Gargantuan', 'Colossal', 'Supercolossal'].includes(size);
        const minCrew = matched?.minCrew ?? 0;
        const maxCrew = matched?.maxCrew ?? 0;
        const mounts = matched?.mounts || { forward: [], port: [], starboard: [], aft: [], turret: [] };
        const special = matched?.special || '';
        const isDrone = /no life support|drone frame|no crew quarters/i.test(special) ||
            (minCrew === 0 && maxCrew === 0 && size === 'Tiny');

        return {
            grid_width: gridConfig.grid_width,
            grid_length: gridConfig.grid_length,
            maxBays, size,
            frameName: matched?.name || frameKey,
            family, multiDeck,
            minCrew, maxCrew, mounts, isDrone, special
        };
    }
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = FrameConfiguration;
}
