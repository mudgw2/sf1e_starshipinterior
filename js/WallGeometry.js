const WallGeometry = {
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

        // Build corridor walls from the perimeter of the corridor UNION,
        // not from each rectangle independently. This removes internal seams
        // where corridors overlap or meet and leaves the full width of every
        // side passage open.
        const subtractIntervals = (start, end, cuts) => {
            const sorted = cuts
                .map(([a, b]) => [Math.max(start, Math.min(a, b)), Math.min(end, Math.max(a, b))])
                .filter(([a, b]) => b - a > 1)
                .sort((a, b) => a[0] - b[0]);
            const merged = [];
            sorted.forEach(([a, b]) => {
                const last = merged[merged.length - 1];
                if (last && a <= last[1] + 1) last[1] = Math.max(last[1], b);
                else merged.push([a, b]);
            });
            const result = [];
            let cursor = start;
            merged.forEach(([a, b]) => {
                if (a > cursor + 2) result.push([cursor, a]);
                cursor = Math.max(cursor, b);
            });
            if (end > cursor + 2) result.push([cursor, end]);
            return result;
        };

        const solidCorridors = (corridors || []).filter(c =>
            c && !c.isSpur && [c.x, c.y, c.w, c.h].every(Number.isFinite) && c.w > 0 && c.h > 0
        );
        solidCorridors.forEach((c, index) => {
            const edges = [
                { axis: 'v', value: c.x, start: c.y, end: c.y + c.h },
                { axis: 'v', value: c.x + c.w, start: c.y, end: c.y + c.h },
                { axis: 'h', value: c.y, start: c.x, end: c.x + c.w },
                { axis: 'h', value: c.y + c.h, start: c.x, end: c.x + c.w }
            ];

            edges.forEach(edge => {
                const cuts = [];
                solidCorridors.forEach((other, otherIndex) => {
                    if (otherIndex === index) return;
                    // A wall is internal whenever another corridor occupies
                    // space across that edge, including exact edge-to-edge joins.
                    if (edge.axis === 'v') {
                        if (other.x < edge.value + 0.5 && other.x + other.w > edge.value - 0.5) {
                            cuts.push([other.y, other.y + other.h]);
                        }
                    } else if (other.y < edge.value + 0.5 && other.y + other.h > edge.value - 0.5) {
                        cuts.push([other.x, other.x + other.w]);
                    }
                });

                // Door openings are cut only when the door rectangle actually
                // intersects this perimeter edge; no projected/remote cuts.
                rooms.forEach(room => {
                    const d = room.door;
                    if (!d) return;
                    if (edge.axis === 'v') {
                        const intersectsEdge = d.x <= edge.value + 1 && d.x + d.w >= edge.value - 1;
                        if (intersectsEdge) cuts.push([d.y, d.y + d.h]);
                    } else {
                        const intersectsEdge = d.y <= edge.value + 1 && d.y + d.h >= edge.value - 1;
                        if (intersectsEdge) cuts.push([d.x, d.x + d.w]);
                    }
                });

                subtractIntervals(edge.start, edge.end, cuts).forEach(([a, b]) => {
                    walls.push(edge.axis === 'v'
                        ? { x1: edge.value, y1: a, x2: edge.value, y2: b, thickness: t }
                        : { x1: a, y1: edge.value, x2: b, y2: edge.value, thickness: t });
                });
            });
        });

        return walls;
    }
};

if (typeof module !== 'undefined' && module.exports) module.exports = WallGeometry;
