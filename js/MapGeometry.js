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
        const isH = Math.abs(wall.y1 - wall.y2) < 1;
        const isV = Math.abs(wall.x1 - wall.x2) < 1;
        if (!isH && !isV) return [wall];

        const cuts = [];
        if (door && door.w > 0 && door.h > 0) {
            if (isH && Math.abs(wall.y1 - door.y) <= door.h + 4 && Math.abs(wall.y1 - (door.y + door.h)) <= door.h + 4) {
                cuts.push([door.x, door.x + door.w]);
            }
            if (isV && Math.abs(wall.x1 - door.x) <= door.w + 4 && Math.abs(wall.x1 - (door.x + door.w)) <= door.w + 4) {
                cuts.push([door.y, door.y + door.h]);
            }
        }

        (corridors || []).forEach(c => {
            if (c.isSpur) return;
            if (isH) {
                const y = wall.y1;
                if (y > c.y + 1 && y < c.y + c.h - 1) {
                    cuts.push([c.x, c.x + c.w]);
                }
            } else if (isV) {
                const x = wall.x1;
                if (x > c.x + 1 && x < c.x + c.w - 1) {
                    cuts.push([c.y, c.y + c.h]);
                }
            }
        });

        let start = isH ? Math.min(wall.x1, wall.x2) : Math.min(wall.y1, wall.y2);
        let end = isH ? Math.max(wall.x1, wall.x2) : Math.max(wall.y1, wall.y2);
        if (end - start < 2) return [];

        cuts.sort((a, b) => a[0] - b[0]);
        const segments = [];
        let cursor = start;
        cuts.forEach(([cStart, cEnd]) => {
            if (cEnd <= cursor || cStart >= end) return;
            if (cStart > cursor + 2) {
                segments.push(isH
                    ? { x1: cursor, y1: wall.y1, x2: cStart, y2: wall.y2, thickness: wall.thickness }
                    : { x1: wall.x1, y1: cursor, x2: wall.x2, y2: cStart, thickness: wall.thickness });
            }
            cursor = Math.max(cursor, cEnd);
        });
        if (end > cursor + 2) {
            segments.push(isH
                ? { x1: cursor, y1: wall.y1, x2: end, y2: wall.y2, thickness: wall.thickness }
                : { x1: wall.x1, y1: cursor, x2: wall.x2, y2: end, thickness: wall.thickness });
        }
        return segments;
    },

    buildWalls: function(rooms, corridors, wallT) {
        const walls = [];
        const t = wallT || 5;

        rooms.forEach(room => {
            const edges = [
                { x1: room.x, y1: room.y, x2: room.x + room.w, y2: room.y },
                { x1: room.x, y1: room.y + room.h, x2: room.x + room.w, y2: room.y + room.h },
                { x1: room.x, y1: room.y, x2: room.x, y2: room.y + room.h },
                { x1: room.x + room.w, y1: room.y, x2: room.x + room.w, y2: room.y + room.h }
            ];
            edges.forEach(edge => {
                if (room.door) {
                    const d = room.door;
                    const isH = Math.abs(edge.y1 - edge.y2) < 1;
                    if (isH) {
                        const doorOnTop = Math.abs(d.y - room.y) < 8;
                        const doorOnBot = Math.abs(d.y - (room.y + room.h)) < 8;
                        const thisIsTop = Math.abs(edge.y1 - room.y) < 1;
                        const thisIsBot = Math.abs(edge.y1 - (room.y + room.h)) < 1;
                        let rawSegs = [{ ...edge, thickness: t }];
                        if ((doorOnTop && thisIsTop) || (doorOnBot && thisIsBot)) {
                            rawSegs = [];
                            if (d.x > edge.x1 + 2) {
                                rawSegs.push({ x1: edge.x1, y1: edge.y1, x2: d.x, y2: edge.y2, thickness: t });
                            }
                            if (d.x + d.w < edge.x2 - 2) {
                                rawSegs.push({ x1: d.x + d.w, y1: edge.y1, x2: edge.x2, y2: edge.y2, thickness: t });
                            }
                        }
                        rawSegs.forEach(seg => {
                            walls.push(...this.clipWallAgainstCorridors(seg, corridors, room.door));
                        });
                    } else {
                        const doorOnLeft = Math.abs(d.x - room.x) < 8;
                        const doorOnRight = Math.abs(d.x - (room.x + room.w)) < 8;
                        const thisIsLeft = Math.abs(edge.x1 - room.x) < 1;
                        const thisIsRight = Math.abs(edge.x1 - (room.x + room.w)) < 1;
                        let rawSegs = [{ ...edge, thickness: t }];
                        if ((doorOnLeft && thisIsLeft) || (doorOnRight && thisIsRight)) {
                            rawSegs = [];
                            if (d.y > edge.y1 + 2) {
                                rawSegs.push({ x1: edge.x1, y1: edge.y1, x2: edge.x2, y2: d.y, thickness: t });
                            }
                            if (d.y + d.h < edge.y2 - 2) {
                                rawSegs.push({ x1: edge.x1, y1: d.y + d.h, x2: edge.x2, y2: edge.y2, thickness: t });
                            }
                        }
                        rawSegs.forEach(seg => {
                            walls.push(...this.clipWallAgainstCorridors(seg, corridors, room.door));
                        });
                    }
                } else {
                    walls.push(...this.clipWallAgainstCorridors({ ...edge, thickness: t }, corridors, null));
                }
            });
        });

        corridors.forEach(c => {
            if (c.isSpur) return;
            const leftDoors = [], rightDoors = [];
            rooms.forEach(r => {
                if (!r.door) return;
                if (Math.abs(r.door.x - c.x) < 10) leftDoors.push({ y: r.door.y, h: r.door.h });
                if (Math.abs(r.door.x - (c.x + c.w)) < 10) rightDoors.push({ y: r.door.y, h: r.door.h });
            });
            const punch = (x, doors) => {
                const sorted = doors.slice().sort((a, b) => a.y - b.y);
                let cursor = c.y;
                sorted.forEach(d => {
                    if (d.y > cursor + 2) walls.push({ x1: x, y1: cursor, x2: x, y2: d.y, thickness: t });
                    cursor = d.y + d.h;
                });
                if (cursor < c.y + c.h - 2) walls.push({ x1: x, y1: cursor, x2: x, y2: c.y + c.h, thickness: t });
            };
            punch(c.x, leftDoors);
            punch(c.x + c.w, rightDoors);
        });

        return walls;
    }
};