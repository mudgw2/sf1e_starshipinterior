const MapGeometry = {
    normalizeKey: function(key) {
        if (!key) return '';
        return key.toString().toLowerCase().trim().replace(/[\(\)]/g, '').replace(/[\s\-]+/g, '_');
    },

    getFrameFamily: function(frameName, size) {
        const n = (frameName || '').toLowerCase();
        if (/interceptor|fighter|racer|pioneer|probe|drone/.test(n)) return 'fighter';
        if (/skiff|shuttle|courier/.test(n)) return 'shuttle';
        if (/freighter|hauler|mining|tanker|bulk|supertanker/.test(n)) return 'freighter';
        if (/carrier|supercarrier|colony|base ship/.test(n)) return 'carrier';
        if (/destroyer|cruiser|battleship|dreadnought|ultranought/.test(n)) return 'warship';
        if (/explorer|science|medical|transport|oma/.test(n)) return 'explorer';
        if (size === 'Tiny') return 'fighter';
        if (size === 'Small') return 'shuttle';
        if (/Gargantuan|Colossal|Supercolossal/.test(size || '')) return 'warship';
        return 'explorer';
    },

    getHullPath: function(size, family, archetype) {
        return HullGeometry.getHullPath(size, family, archetype);
    },

    getHullPoints: function(size, family, archetype) {
        return HullGeometry.getHullPoints(size, family, archetype);
    },

    getHullBoundary: function(frame, padX, padY, size, family, archetype) {
        return HullGeometry.getHullBoundary(frame, padX, padY, size, family, archetype);
    },

    getHullEdgePoint: function(frame, padX, padY, size, family, archetype, axis, value, edge) {
        return HullGeometry.getHullEdgePoint(frame, padX, padY, size, family, archetype, axis, value, edge);
    },

    pointInsideHull: function(px, py, hullX, hullY, hullW, hullH, points) {
        return HullGeometry.pointInsideHull(px, py, hullX, hullY, hullW, hullH, points);
    },

    rectInsideHull: function(rect, frame, padX, padY, size, family, archetype) {
        return HullGeometry.rectInsideHull(rect, frame, padX, padY, size, family, archetype);
    },

    computeRequiredHullPadding: function(frame, corridors, rooms, size, family, archetype, basePadX, basePadY, gridScale) {
        return HullGeometry.computeRequiredHullPadding(frame, corridors, rooms, size, family, archetype, basePadX, basePadY, gridScale);
    },

    buildAirlocks: function(frame, corridor, padX, padY, size, family, archetype) {
        return AuxiliaryStructures.buildAirlocks(frame, corridor, padX, padY, size, family, archetype, {
            getHullBoundary: this.getHullBoundary.bind(this),
            getHullEdgePoint: this.getHullEdgePoint.bind(this),
            normalizeKey: this.normalizeKey.bind(this)
        });
    },

    buildStorageClosets: function(rooms, corridors, gridScale, seed, revision) {
        return AuxiliaryStructures.buildStorageClosets(rooms, corridors, gridScale, seed, revision, {
            getHullBoundary: this.getHullBoundary.bind(this),
            getHullEdgePoint: this.getHullEdgePoint.bind(this),
            normalizeKey: this.normalizeKey.bind(this)
        });
    },

    buildWeaponMounts: function(frame, mounts, padX, padY, size, family, archetype) {
        return AuxiliaryStructures.buildWeaponMounts(frame, mounts, padX, padY, size, family, archetype, {
            getHullBoundary: this.getHullBoundary.bind(this),
            getHullEdgePoint: this.getHullEdgePoint.bind(this),
            normalizeKey: this.normalizeKey.bind(this)
        });
    },

    clipWallAgainstCorridors: function(wall, corridors, door) {
        return WallGeometry.clipWallAgainstCorridors(wall, corridors, door);
    },

    buildWalls: function(rooms, corridors, wallT) {
        return WallGeometry.buildWalls(rooms, corridors, wallT);
    }

};