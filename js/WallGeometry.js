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

if (typeof module !== 'undefined' && module.exports) module.exports = WallGeometry;
