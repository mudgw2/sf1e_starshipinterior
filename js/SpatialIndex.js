const SpatialIndex = {
    create: function(cellSize = 128) {
        const size = Math.max(16, Number(cellSize) || 128);
        const buckets = new Map();
        const keysFor = rect => {
            const minX = Math.floor(rect.x / size);
            const maxX = Math.floor((rect.x + rect.w) / size);
            const minY = Math.floor(rect.y / size);
            const maxY = Math.floor((rect.y + rect.h) / size);
            const keys = [];
            for (let x = minX; x <= maxX; x++) {
                for (let y = minY; y <= maxY; y++) keys.push(x + ':' + y);
            }
            return keys;
        };
        return {
            insert(rect) {
                for (const key of keysFor(rect)) {
                    if (!buckets.has(key)) buckets.set(key, []);
                    buckets.get(key).push(rect);
                }
            },
            query(rect, padding = 0) {
                const expanded = {
                    x: rect.x - padding, y: rect.y - padding,
                    w: rect.w + padding * 2, h: rect.h + padding * 2
                };
                const found = new Set();
                for (const key of keysFor(expanded)) {
                    for (const item of buckets.get(key) || []) found.add(item);
                }
                return [...found];
            }
        };
    },
    rectsOverlap: function(a, b, gap) {
        const g = gap || 0;
        return !(a.x + a.w + g <= b.x || b.x + b.w + g <= a.x || a.y + a.h + g <= b.y || b.y + b.h + g <= a.y);
    }
};
if (typeof module !== 'undefined' && module.exports) module.exports = SpatialIndex;
