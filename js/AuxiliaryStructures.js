const AuxiliaryStructures = {
    buildAirlocks: function(frame, corridor, padX, padY, size, family, archetype, helpers = {}) {
        const airlocks = [];
        const airlockChambers = [];
        const spurs = [];
        const boundary = helpers.getHullBoundary(frame, padX, padY, size, family, archetype);
        const doorW = 16;
        const doorH = 10;
        const chamberDepth = 22;
        const chamberSpan = 28;
        const spurW = Math.max(14, Math.min(corridor.w, 18));
        const midY = boundary.port.y;

        {
            const cx = boundary.bow.x - chamberSpan / 2;
            const cy = boundary.bow.y + 4;
            const outerX = boundary.bow.x - doorW / 2;
            const outerY = boundary.bow.y - doorH / 2;
            airlocks.push({ x: outerX, y: outerY, w: doorW, h: doorH, side: 'bow' });
            airlockChambers.push({
                x: cx, y: cy, w: chamberSpan, h: chamberDepth, side: 'bow',
                innerHatch: { x: boundary.bow.x - 7, y: cy + chamberDepth - 2, w: 14, h: 4 }
            });
            const sx = corridor.x + (corridor.w - spurW) / 2;
            const spurTop = cy + chamberDepth;
            const spurBottom = corridor.y;
            if (spurBottom > spurTop) spurs.push({ x: sx, y: spurTop, w: spurW, h: spurBottom - spurTop, isSpur: true });
        }

        {
            const cx = boundary.aft.x - chamberSpan / 2;
            const cy = boundary.aft.y - chamberDepth - 4;
            const outerX = boundary.aft.x - doorW / 2;
            const outerY = boundary.aft.y - doorH / 2;
            airlocks.push({ x: outerX, y: outerY, w: doorW, h: doorH, side: 'aft' });
            airlockChambers.push({
                x: cx, y: cy, w: chamberSpan, h: chamberDepth, side: 'aft',
                innerHatch: { x: boundary.aft.x - 7, y: cy - 2, w: 14, h: 4 }
            });
            const sx = corridor.x + (corridor.w - spurW) / 2;
            const sy = corridor.y + corridor.h;
            const spurBottom = cy;
            if (spurBottom > sy) spurs.push({ x: sx, y: sy, w: spurW, h: spurBottom - sy, isSpur: true });
        }

        {
            const w = doorH, h = doorW;
            const outerX = boundary.port.x - w / 2;
            const outerY = midY - h / 2;
            const cx = boundary.port.x + 4;
            const cy = midY - chamberSpan / 2;
            airlocks.push({ x: outerX, y: outerY, w, h, side: 'port' });
            airlockChambers.push({
                x: cx, y: cy, w: chamberDepth, h: chamberSpan, side: 'port',
                innerHatch: { x: cx + chamberDepth - 2, y: midY - 7, w: 4, h: 14 }
            });
            const sx = cx + chamberDepth;
            const sy = midY - spurW / 2;
            const spurRight = corridor.x;
            if (spurRight > sx) spurs.push({ x: sx, y: sy, w: spurRight - sx, h: spurW, isSpur: true });
        }

        {
            const w = doorH, h = doorW;
            const outerX = boundary.starboard.x - w / 2;
            const outerY = midY - h / 2;
            const cx = boundary.starboard.x - chamberDepth - 4;
            const cy = midY - chamberSpan / 2;
            airlocks.push({ x: outerX, y: outerY, w, h, side: 'starboard' });
            airlockChambers.push({
                x: cx, y: cy, w: chamberDepth, h: chamberSpan, side: 'starboard',
                innerHatch: { x: cx - 2, y: midY - 7, w: 4, h: 14 }
            });
            const sx = corridor.x + corridor.w;
            const spurRight = cx;
            const sy = midY - spurW / 2;
            if (spurRight > sx) spurs.push({ x: sx, y: sy, w: spurRight - sx, h: spurW, isSpur: true });
        }

        return { airlocks, airlockChambers, spurs };
    },
    buildStorageClosets: function(rooms, corridors, gridScale, seed, revision, helpers = {}) {
        const scale = gridScale || 32;
        let state = ((seed >>> 0) ^ Math.imul((revision || 0) + 17, 0x85EBCA6B)) || 1;
        const rand = () => {
            state = (state + 0x6D2B79F5) >>> 0;
            let t = state;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };

        const closets = [];
        const isLockedKey = k => ['bridge', 'power_core', 'engine', 'thrusters_primer'].includes(helpers.normalizeKey(k));
        const rectsTouchOrOverlap = (a, b, pad = 2) =>
            !(a.x + a.w + pad <= b.x || b.x + b.w + pad <= a.x || a.y + a.h + pad <= b.y || b.y + b.h + pad <= a.y);

        const targetCount = Math.min(5, Math.max(2, Math.floor((rooms || []).length * 0.5)));
        const candidates = [];

        (rooms || []).forEach(room => {
            if (!room || room.w < scale * 1.5 || room.h < scale * 1.5) return;
            const cw = Math.round(scale * 0.65);
            const ch = Math.round(scale * 0.65);
            const sides = [
                { x: room.x - cw - 4, y: room.y + 6, door: { x: room.x - 5, y: room.y + 10, w: 3, h: 10 }, host: room.label || room.key },
                { x: room.x + room.w + 4, y: room.y + Math.max(6, room.h - ch - 6), door: { x: room.x + room.w + 2, y: room.y + Math.max(10, room.h - ch - 2), w: 3, h: 10 }, host: room.label || room.key }
            ];
            sides.forEach(s => {
                candidates.push({ x: s.x, y: s.y, w: cw, h: ch, door: s.door, host: s.host, isLocked: isLockedKey(room.key) });
            });
        });

        const mainCorridor = (corridors || []).find(c => !c.isSpur);
        if (mainCorridor && mainCorridor.h > scale * 3) {
            const cw = Math.round(scale * 0.55);
            const ch = Math.round(scale * 0.75);
            for (let y = mainCorridor.y + 12; y + ch < mainCorridor.y + mainCorridor.h - 12; y += Math.round(scale * 1.5)) {
                candidates.push({
                    x: mainCorridor.x - cw - 3,
                    y,
                    w: cw,
                    h: ch,
                    door: { x: mainCorridor.x - 4, y: y + ch / 2 - 5, w: 3, h: 10 },
                    host: 'CORRIDOR',
                    isLocked: false
                });
                candidates.push({
                    x: mainCorridor.x + mainCorridor.w + 3,
                    y,
                    w: cw,
                    h: ch,
                    door: { x: mainCorridor.x + mainCorridor.w + 1, y: y + ch / 2 - 5, w: 3, h: 10 },
                    host: 'CORRIDOR',
                    isLocked: false
                });
            }
        }

        for (let i = candidates.length - 1; i > 0; i--) {
            const j = Math.floor(rand() * (i + 1));
            [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
        }

        for (const cand of candidates) {
            if (closets.length >= targetCount) break;
            const rect = { x: cand.x, y: cand.y, w: cand.w, h: cand.h };
            const hitsRoom = (rooms || []).some(r => rectsTouchOrOverlap(rect, r, 1));
            const hitsCorridor = (corridors || []).some(c => rectsTouchOrOverlap(rect, c, 1));
            const hitsCloset = closets.some(existing => rectsTouchOrOverlap(rect, existing, 6));
            const hitsDoor = (rooms || []).some(r => r.door && rectsTouchOrOverlap(rect, r.door, 4));
            if (!hitsRoom && !hitsCorridor && !hitsCloset && !hitsDoor) {
                closets.push(cand);
            }
        }

        return closets;
    },
    buildWeaponMounts: function(frame, mounts, padX, padY, size, family, archetype, helpers = {}) {
        if (!mounts) return [];
        const out = [];
        const place = (arc, list) => {
            if (!list || !list.length) return;
            list.forEach((label, i) => {
                const count = list.length;
                let point = null, w = 12, h = 6;
                if (arc === 'forward' || arc === 'aft') {
                    const nx = 50 + (i - (count - 1) / 2) * Math.min(8, 28 / Math.max(count, 1));
                    point = helpers.getHullEdgePoint(frame, padX, padY, size, family, archetype, 'x', nx, arc === 'aft' ? 'max' : 'min');
                } else if (arc === 'port' || arc === 'starboard') {
                    const ny = 50 + (i - (count - 1) / 2) * Math.min(12, 36 / Math.max(count, 1));
                    point = helpers.getHullEdgePoint(frame, padX, padY, size, family, archetype, 'y', ny, arc === 'starboard' ? 'max' : 'min');
                    w = 12; h = 6;
                } else if (arc === 'turret') {
                    const nx = 50 + (i - (count - 1) / 2) * 10;
                    const edge = helpers.getHullEdgePoint(frame, padX, padY, size, family, archetype, 'x', nx, 'min');
                    point = edge ? { x: edge.x, y: edge.y + 20 } : null;
                    w = 10; h = 10;
                }
                if (!point) return;
                out.push({ x: point.x - w / 2, y: point.y - h / 2, cx: point.x, cy: point.y, anchorX: point.x, anchorY: point.y, w, h, angle: point.angle || 0, arc, label });
            });
        };
        place('forward', mounts.forward);
        place('aft', mounts.aft);
        place('port', mounts.port);
        place('starboard', mounts.starboard);
        place('turret', mounts.turret);
        return out;
    }
};

if (typeof module !== 'undefined' && module.exports) module.exports = AuxiliaryStructures;
