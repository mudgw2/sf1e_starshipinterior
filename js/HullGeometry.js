const HullGeometry = {
    _hullPointCache: new Map(),
    getHullPath: function(size, family, archetype) {
        const arch = archetype || 'linear';
        const fam = family || 'explorer';
        const s = size || 'Medium';

        const linear = {
            fighter: {
                Tiny: 'M 50,1 L 56,4 62,12 68,22 72,34 74,48 72,62 68,74 62,84 54,92 50,96 L 46,92 38,84 32,74 28,62 26,48 28,34 32,22 38,12 44,4 Z',
                default: 'M 50,1 L 55,3 60,10 64,20 68,30 70,40 78,48 82,54 78,60 70,64 68,74 64,84 56,92 50,97 L 44,92 36,84 32,74 30,64 22,60 18,54 22,48 30,40 32,30 36,20 40,10 45,3 Z'
            },
            shuttle: {
                default: 'M 50,2 L 58,5 66,14 72,26 76,40 78,52 74,64 78,72 74,80 66,88 56,94 50,97 L 44,94 34,88 26,80 22,72 26,64 22,52 24,40 28,26 34,14 42,5 Z'
            },
            explorer: {
                default: 'M 50,1 L 58,4 66,12 70,22 72,32 74,42 82,50 86,56 82,62 74,66 72,76 68,86 58,93 50,97 L 42,93 32,86 28,76 26,66 18,62 14,56 18,50 26,42 28,32 30,22 34,12 42,4 Z'
            },
            freighter: {
                default: 'M 50,3 L 60,6 70,14 76,24 80,36 84,48 88,56 88,66 84,76 76,86 64,93 50,97 L 36,93 24,86 16,76 12,66 12,56 16,48 20,36 24,24 30,14 40,6 Z'
            },
            warship: {
                default: 'M 50,1 L 56,3 62,10 66,20 70,30 74,40 84,48 90,54 90,62 84,68 74,72 72,82 66,90 56,95 50,98 L 44,95 34,90 28,82 26,72 16,68 10,62 10,54 16,48 26,40 30,30 34,20 38,10 44,3 Z'
            },
            carrier: {
                default: 'M 50,2 L 58,5 66,12 72,22 78,32 88,40 94,48 96,56 94,64 88,72 78,80 70,88 58,94 50,97 L 42,94 30,88 22,80 12,72 6,64 4,56 6,48 12,40 22,32 28,22 34,12 42,5 Z'
            }
        };

        const compact = {
            default: 'M 50,4 ' +
                'L 62,8 74,16 84,28 92,42 96,56 92,70 84,82 72,92 58,97 50,98 ' +
                'L 42,97 28,92 16,82 8,70 4,56 8,42 16,28 26,16 38,8 Z',
            large: 'M 50,3 ' +
                'L 60,6 72,12 82,22 90,34 96,48 98,58 96,68 90,80 80,90 66,96 50,98 ' +
                'L 34,96 20,90 10,80 4,68 2,58 4,48 10,34 18,22 28,12 40,6 Z'
        };

        const sprawling = {
            default: 'M 50,2 L 58,5 64,14 68,26 70,36 ' +
                '80,40 92,44 96,50 96,58 92,64 80,68 ' +
                '70,72 68,82 62,90 54,95 50,97 ' +
                'L 46,95 38,90 32,82 30,72 ' +
                '20,68 8,64 4,58 4,50 8,44 20,40 ' +
                '30,36 32,26 36,14 42,5 Z',
            carrier: 'M 50,2 L 58,4 66,12 72,24 76,34 ' +
                '86,38 96,42 98,50 98,60 96,68 86,72 ' +
                '76,76 72,86 64,93 50,97 ' +
                'L 36,93 28,86 24,76 14,72 4,68 2,60 2,50 4,42 14,38 ' +
                '24,34 28,24 34,12 42,4 Z'
        };

        if (arch === 'compact') {
            return ['Huge', 'Gargantuan', 'Colossal', 'Supercolossal'].includes(s) ? compact.large : compact.default;
        }
        if (arch === 'sprawling') {
            return fam === 'carrier' ? sprawling.carrier : sprawling.default;
        }
        if (s === 'Tiny' && linear[fam]?.Tiny) return linear[fam].Tiny;
        return linear[fam]?.default || linear.explorer.default;
    },
    getHullPoints: function(size, family, archetype) {
        const path = HullGeometry.getHullPath(size, family, archetype);
        if (this._hullPointCache.has(path)) return this._hullPointCache.get(path);

        const numbers = (path.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
        const points = [];
        for (let i = 0; i + 1 < numbers.length; i += 2) {
            points.push(Object.freeze({ x: numbers[i], y: numbers[i + 1] }));
        }
        const cachedPoints = Object.freeze(points);
        this._hullPointCache.set(path, cachedPoints);
        return cachedPoints;
    },
    getHullBoundary: function(frame, padX, padY, size, family, archetype) {
        const points = HullGeometry.getHullPoints(size, family, archetype);
        if (points.length < 3) {
            return {
                bow: { x: frame.x + frame.w / 2, y: frame.y - padY },
                aft: { x: frame.x + frame.w / 2, y: frame.y + frame.h + padY },
                port: { x: frame.x - padX, y: frame.y + frame.h / 2 },
                starboard: { x: frame.x + frame.w + padX, y: frame.y + frame.h / 2 }
            };
        }

        const hullX = frame.x - padX;
        const hullY = frame.y - padY;
        const hullW = frame.w + padX * 2;
        const hullH = frame.h + padY * 2;
        const verticalHits = [];
        const horizontalHits = [];
        const center = 50;
        for (let i = 0; i < points.length; i++) {
            const a = points[i];
            const b = points[(i + 1) % points.length];
            if ((a.x <= center && b.x >= center) || (b.x <= center && a.x >= center)) {
                if (a.x !== b.x) {
                    const t = (center - a.x) / (b.x - a.x);
                    if (t >= 0 && t <= 1) verticalHits.push(a.y + (b.y - a.y) * t);
                } else if (a.x === center) {
                    verticalHits.push(a.y, b.y);
                }
            }
            if ((a.y <= center && b.y >= center) || (b.y <= center && a.y >= center)) {
                if (a.y !== b.y) {
                    const t = (center - a.y) / (b.y - a.y);
                    if (t >= 0 && t <= 1) horizontalHits.push(a.x + (b.x - a.x) * t);
                } else if (a.y === center) {
                    horizontalHits.push(a.x, b.x);
                }
            }
        }
        const unique = values => [...new Set(values.map(v => Math.round(v * 1000) / 1000))];
        const vy = unique(verticalHits);
        const hx = unique(horizontalHits);
        const bowY = vy.length ? Math.min(...vy) : 2;
        const aftY = vy.length ? Math.max(...vy) : 98;
        const portX = hx.length ? Math.min(...hx) : 2;
        const starboardX = hx.length ? Math.max(...hx) : 98;
        return {
            bow: { x: hullX + hullW * 0.5, y: hullY + hullH * bowY / 100 },
            aft: { x: hullX + hullW * 0.5, y: hullY + hullH * aftY / 100 },
            port: { x: hullX + hullW * portX / 100, y: hullY + hullH * 0.5 },
            starboard: { x: hullX + hullW * starboardX / 100, y: hullY + hullH * 0.5 }
        };
    },
    getHullEdgePoint: function(frame, padX, padY, size, family, archetype, axis, value, edge) {
        const points = HullGeometry.getHullPoints(size, family, archetype);
        if (points.length < 3) return null;

        const hullX = frame.x - padX;
        const hullY = frame.y - padY;
        const hullW = frame.w + padX * 2;
        const hullH = frame.h + padY * 2;
        const hits = [];
        const addHit = (x, y, a, b) => {
            const dx = (b.x - a.x) * hullW / 100;
            const dy = (b.y - a.y) * hullH / 100;
            hits.push({ x, y, dx, dy, segmentLength: Math.hypot(dx, dy) });
        };

        for (let i = 0; i < points.length; i++) {
            const a = points[i];
            const b = points[(i + 1) % points.length];
            const av = a[axis], bv = b[axis];
            const amin = Math.min(av, bv), amax = Math.max(av, bv);
            if (value < amin - 1e-8 || value > amax + 1e-8) continue;

            if (Math.abs(av - bv) < 1e-8) {
                if (Math.abs(value - av) < 1e-8) {
                    addHit(a.x, a.y, a, b);
                    addHit(b.x, b.y, a, b);
                }
                continue;
            }
            const t = (value - av) / (bv - av);
            if (t < -1e-8 || t > 1 + 1e-8) continue;
            addHit(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a, b);
        }

        const unique = [];
        hits.forEach(hit => {
            const existing = unique.find(p => Math.abs(p.x - hit.x) < 1e-5 && Math.abs(p.y - hit.y) < 1e-5);
            if (!existing) unique.push(hit);
            else if (hit.segmentLength > existing.segmentLength) Object.assign(existing, hit);
        });
        if (!unique.length) return null;

        const coord = axis === 'x' ? 'y' : 'x';
        const target = edge === 'max'
            ? Math.max(...unique.map(hit => hit[coord]))
            : Math.min(...unique.map(hit => hit[coord]));
        const extreme = unique.filter(hit => Math.abs(hit[coord] - target) < 1e-5);
        const hit = extreme.sort((a, b) => b.segmentLength - a.segmentLength)[0];
        return {
            x: hullX + hullW * hit.x / 100,
            y: hullY + hullH * hit.y / 100,
            angle: Math.atan2(hit.dy, hit.dx)
        };
    },
    pointInsideHull: function(px, py, hullX, hullY, hullW, hullH, points) {
        if (!points || points.length < 3 || hullW <= 0 || hullH <= 0) return true;
        const nx = ((px - hullX) / hullW) * 100;
        const ny = ((py - hullY) / hullH) * 100;
        let inside = false;
        for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
            const xi = points[i].x, yi = points[i].y;
            const xj = points[j].x, yj = points[j].y;
            const intersect = ((yi > ny) !== (yj > ny))
                && (nx < ((xj - xi) * (ny - yi)) / ((yj - yi) || 1e-9) + xi);
            if (intersect) inside = !inside;
        }
        return inside;
    },
    rectInsideHull: function(rect, frame, padX, padY, size, family, archetype) {
        const points = HullGeometry.getHullPoints(size, family, archetype);
        if (!points || points.length < 3) return true;

        const hullX = frame.x - padX;
        const hullY = frame.y - padY;
        const hullW = frame.w + padX * 2;
        const hullH = frame.h + padY * 2;
        if (![rect.x, rect.y, rect.w, rect.h, hullX, hullY, hullW, hullH].every(Number.isFinite) ||
            rect.w <= 0 || rect.h <= 0 || hullW <= 0 || hullH <= 0) return false;

        const corners = [
            { x: rect.x, y: rect.y },
            { x: rect.x + rect.w, y: rect.y },
            { x: rect.x + rect.w, y: rect.y + rect.h },
            { x: rect.x, y: rect.y + rect.h }
        ];
        if (!corners.every(point => HullGeometry.pointInsideHull(point.x, point.y, hullX, hullY, hullW, hullH, points))) {
            return false;
        }

        const toWorld = point => ({
            x: hullX + hullW * point.x / 100,
            y: hullY + hullH * point.y / 100
        });
        const polygon = points.map(toWorld);
        const insideRectStrict = point =>
            point.x > rect.x + 1e-8 && point.x < rect.x + rect.w - 1e-8 &&
            point.y > rect.y + 1e-8 && point.y < rect.y + rect.h - 1e-8;

        // A concave hull can cut through a rectangle even when all four
        // corners are inside. Reject any hull vertex strictly inside it.
        if (polygon.some(insideRectStrict)) return false;

        const orientation = (a, b, c) =>
            (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
        const properIntersection = (a, b, c, d) => {
            const abC = orientation(a, b, c);
            const abD = orientation(a, b, d);
            const cdA = orientation(c, d, a);
            const cdB = orientation(c, d, b);
            return ((abC > 1e-8 && abD < -1e-8) || (abC < -1e-8 && abD > 1e-8)) &&
                ((cdA > 1e-8 && cdB < -1e-8) || (cdA < -1e-8 && cdB > 1e-8));
        };
        const edges = [
            [corners[0], corners[1]], [corners[1], corners[2]],
            [corners[2], corners[3]], [corners[3], corners[0]]
        ];
        for (let i = 0; i < polygon.length; i++) {
            const a = polygon[i], b = polygon[(i + 1) % polygon.length];
            if (edges.some(([c, d]) => properIntersection(a, b, c, d))) return false;
        }
        return true;
    },
    computeRequiredHullPadding: function(frame, corridors, rooms, size, family, archetype, basePadX, basePadY, gridScale) {
        const scale = Number.isFinite(gridScale) && gridScale > 0 ? gridScale : 32;
        let padX = Math.max(96, basePadX || Math.round(frame.w * 0.42));
        let padY = Math.max(100, basePadY || Math.round(frame.h * 0.32));
        const chamberDepth = 22;
        const chamberSpan = 28;
        const doorW = 16;
        const doorH = 10;

        const allInteriorRects = [...(corridors || []), ...(rooms || [])]
            .filter(r => r && Number.isFinite(r.x) && Number.isFinite(r.y) &&
                Number.isFinite(r.w) && Number.isFinite(r.h) && r.w > 0 && r.h > 0);

        // Bound the fitting work. The previous loop could perform 40 passes and
        // increase padding once for every failing rectangle in each pass.
        const maxPasses = 8;
        const padStep = Math.max(12, Math.round(scale * 0.5));
        for (let iter = 0; iter < maxPasses; iter++) {
            const boundary = HullGeometry.getHullBoundary(frame, padX, padY, size, family, archetype);
            const midY = boundary.port.y;
            const chambers = [
                { x: boundary.bow.x - chamberSpan / 2, y: boundary.bow.y + 4, w: chamberSpan, h: chamberDepth + 6 },
                { x: boundary.aft.x - chamberSpan / 2, y: boundary.aft.y - chamberDepth - 10, w: chamberSpan, h: chamberDepth + 6 },
                { x: boundary.port.x + 4, y: midY - chamberSpan / 2, w: chamberDepth + 6, h: chamberSpan },
                { x: boundary.starboard.x - chamberDepth - 10, y: midY - chamberSpan / 2, w: chamberDepth + 6, h: chamberSpan }
            ];

            let needsX = false;
            let needsY = false;
            for (const rect of chambers.concat(allInteriorRects)) {
                if (HullGeometry.rectInsideHull(rect, frame, padX, padY, size, family, archetype)) continue;
                if (rect.x < frame.x || rect.x + rect.w > frame.x + frame.w) needsX = true;
                if (rect.y < frame.y || rect.y + rect.h > frame.y + frame.h) needsY = true;
            }

            const bowOuterY = boundary.bow.y - doorH / 2;
            const aftOuterBottom = boundary.aft.y + doorH / 2;
            if (bowOuterY < 16 || aftOuterBottom > frame.y + frame.h + padY - 16) needsY = true;

            if (!needsX && !needsY) break;
            if (needsX) padX += padStep;
            if (needsY) padY += padStep;
        }

        return { padX, padY };
    },
};
if (typeof module !== 'undefined' && module.exports) module.exports = HullGeometry;
