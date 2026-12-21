const CorridorGeometry = {
normalizeCorridors: function(corridors) {
        const epsilon = 0.01;
        const valid = (corridor) => corridor &&
            [corridor.x, corridor.y, corridor.w, corridor.h].every(Number.isFinite) &&
            corridor.w > 0 && corridor.h > 0;
        const result = (corridors || []).filter(valid).map(c => ({
            ...c,
            x: Number(c.x), y: Number(c.y), w: Number(c.w), h: Number(c.h)
        }));

        // Merge only collinear segments that share the same corridor width or
        // height. Perpendicular crossings remain intact as intentional junctions.
        let changed = true;
        while (changed) {
            changed = false;
            outer: for (let i = 0; i < result.length; i++) {
                for (let j = i + 1; j < result.length; j++) {
                    const a = result[i];
                    const b = result[j];
                    const sameVerticalAxis = Math.abs(a.x - b.x) <= epsilon &&
                        Math.abs(a.w - b.w) <= epsilon &&
                        b.y <= a.y + a.h + epsilon && a.y <= b.y + b.h + epsilon;
                    const sameHorizontalAxis = Math.abs(a.y - b.y) <= epsilon &&
                        Math.abs(a.h - b.h) <= epsilon &&
                        b.x <= a.x + a.w + epsilon && a.x <= b.x + b.w + epsilon;

                    if (sameVerticalAxis) {
                        const top = Math.min(a.y, b.y);
                        const bottom = Math.max(a.y + a.h, b.y + b.h);
                        a.y = top;
                        a.h = bottom - top;
                    } else if (sameHorizontalAxis) {
                        const left = Math.min(a.x, b.x);
                        const right = Math.max(a.x + a.w, b.x + b.w);
                        a.x = left;
                        a.w = right - left;
                    } else {
                        continue;
                    }

                    result.splice(j, 1);
                    changed = true;
                    break outer;
                }
            }
        }
        return result;
    },,

    getReachableCorridorIndices: function(corridors, isValidRect) {
        const reachable = new Set();
        if (!corridors.length || !isValidRect(corridors[0])) return reachable;
        const touches = (a, b) =>
            a.x <= b.x + b.w + 1 && a.x + a.w + 1 >= b.x &&
            a.y <= b.y + b.h + 1 && a.y + a.h + 1 >= b.y;
        const queue = [0];
        reachable.add(0);
        while (queue.length) {
            const current = queue.shift();
            for (let i = 0; i < corridors.length; i++) {
                if (reachable.has(i) || !isValidRect(corridors[i])) continue;
                if (touches(corridors[current], corridors[i])) {
                    reachable.add(i);
                    queue.push(i);
                }
            }
        }
        return reachable;
    },

    getDisconnectedCorridorIndices: function(corridors, isValidRect) {
        const reachable = this.getReachableCorridorIndices(corridors, isValidRect);
        return corridors.reduce((indices, corridor, index) => {
            if (isValidRect(corridor) && corridors.length && !reachable.has(index)) indices.push(index);
            return indices;
        }, []);
    }
};

if (typeof module !== 'undefined' && module.exports) module.exports = CorridorGeometry;
