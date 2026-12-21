const RoomPlacement = {
    getRoomRole: function(room) {
        const key = String(room?.key || '').toLowerCase();
        if (key.includes('cargo') || key.includes('freight') || key.includes('storage')) return 'cargo';
        if (key.includes('engineering') || key === 'engine_room') return 'engineering';
        if (key === 'crew_quarters' || key.includes('crew_quarters')) return 'crew';
        return 'general';
    },

    isWithinClearance: function(a, b, clearance) {
        if (!a || !b) return false;
        return !(
            a.x + a.w + clearance <= b.x ||
            b.x + b.w + clearance <= a.x ||
            a.y + a.h + clearance <= b.y ||
            b.y + b.h + clearance <= a.y
        );
    },

    rankCandidates: function(room, candidates, context = {}) {
        const role = this.getRoomRole(room);
        const placed = context.placedRooms || [];
        const cargo = placed.filter(r => this.getRoomRole(r) === 'cargo');
        const core = context.powerCore || placed.find(r => (r.key || '').toLowerCase() === 'power_core');
        const bounds = context.bounds;
        const targetY = role === 'crew' && bounds
            ? bounds.y + (bounds.h - room.h) / 2
            : role === 'engineering' && core
                ? core.y + (core.h - room.h) / 2
                : role === 'cargo' && cargo.length
                    ? cargo.reduce((sum, r) => sum + r.y + r.h / 2, 0) / cargo.length - room.h / 2
                    : null;
        return candidates.slice().sort((a, b) => {
            const score = candidate => {
                let value = targetY === null ? 0 : Math.abs(candidate - targetY);
                if (role === 'cargo' && cargo.length) {
                    const nearest = Math.min(...cargo.map(r => Math.abs((candidate + room.h / 2) - (r.y + r.h / 2))));
                    value += nearest * 0.35;
                }
                return value;
            };
            return score(a) - score(b);
        });
    },
    getPreferredVerticalCandidates: function({ room, bounds, index, count, revision, slotStep, gap, isCrewQuarters }) {
        const preferredYs = [];
        const phase = revision ? (revision % Math.max(count, 1)) : 0;
        const startRatio = isCrewQuarters(room) ? 0.35 : 0;
        const baseY = bounds.y + (((index + phase) % count) + 0.5) * slotStep - room.h / 2;
        preferredYs.push(baseY);
        for (let k = 1; k <= count; k++) {
            preferredYs.push(bounds.y + ((index + k) % count + 0.5) * slotStep - room.h / 2);
            preferredYs.push(bounds.y + ((index - k + count * 10) % count + 0.5) * slotStep - room.h / 2);
        }
        for (let y = bounds.y + bounds.h * startRatio; y + room.h <= bounds.y + bounds.h + 4; y += gap) preferredYs.push(y);
        const targetY = isCrewQuarters(room)
            ? bounds.y + bounds.h - room.h - Math.min(bounds.h * 0.08, room.h * 0.15)
            : baseY;
        const candidateRank = new Map();
        preferredYs.forEach((y, order) => {
            const key = Math.round(y * 100) / 100;
            const prior = candidateRank.get(key);
            if (prior === undefined || order < prior) candidateRank.set(key, order);
        });
        const unique = [...candidateRank.keys()];
        unique.sort((a, b) => {
            const scoreA = Math.abs(a - targetY), scoreB = Math.abs(b - targetY);
            if (Math.abs(scoreA - scoreB) > 0.01) return scoreA - scoreB;
            return candidateRank.get(a) - candidateRank.get(b);
        });
        return unique;
    },
    getPreferredSides: function(room, index, revision) {
        const left = room.preferSide === 'left' ? true
            : room.preferSide === 'right' ? false
            : ((index + revision) % 2 === 0);
        return left ? ['left', 'right'] : ['right', 'left'];
    }
};
if (typeof module !== 'undefined' && module.exports) module.exports = RoomPlacement;
