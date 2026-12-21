const LayoutGeneration = {
    generate: function(options) {
        if (!options || typeof options.buildLayoutData !== 'function') {
            throw new Error('Layout generation requires buildLayoutData.');
        }
        if (typeof options.repairLayout !== 'function') {
            throw new Error('Layout generation requires repairLayout.');
        }
        if (typeof options.validateLayout !== 'function') {
            throw new Error('Layout generation requires validateLayout.');
        }

        const now = typeof options.now === 'function' ? options.now : () => Date.now();
        const buildArgs = Array.isArray(options.buildArgs) ? options.buildArgs : [];
        let phaseStartedAt = now();
        const mapData = options.buildLayoutData(...buildArgs);
        const layoutMs = now() - phaseStartedAt;

        if (!mapData || typeof mapData !== 'object') {
            throw new Error('Layout generation did not return map data.');
        }

        phaseStartedAt = now();
        mapData.autoRepair = options.repairLayout(mapData);
        const repairMs = now() - phaseStartedAt;

        phaseStartedAt = now();
        mapData.validation = options.validateLayout(mapData);
        const validationMs = now() - phaseStartedAt;

        mapData.generationStats = {
            layoutMs,
            repairMs,
            validationMs,
            renderMs: 0,
            totalMs: layoutMs + repairMs + validationMs,
            roomCount: (mapData.rooms || []).length,
            corridorCount: (mapData.corridors || []).length,
            wallCount: (mapData.walls || []).length,
            placementFailureCount: (mapData.placementFailures || []).length,
            validationErrorCount: (mapData.validation?.errors || []).length,
            validationWarningCount: (mapData.validation?.warnings || []).length
        };

        return mapData;
    }
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = LayoutGeneration;
}
