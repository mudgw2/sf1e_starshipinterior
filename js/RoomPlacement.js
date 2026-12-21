const RoomPlacement = {
    getRoomRole: function(room) {
        const key = String(room?.key || '').toLowerCase();
        if (key.includes('cargo') || key.includes('freight') || key.includes('storage')) return 'cargo';
        if (key.includes('engineering') || key === 'engine_room') return 'engineering';
        if (key.includes('crew_quarters') || key.includes('captains_quarters') || key.includes('officer_quarters')) return 'crew';
        if (key.includes('galley') || key.includes('mess_hall') || key.includes('observation_lounge')) return 'social';
        if (key.includes('washroom') || key.includes('utility_room')) return 'service';
        if (key.includes('medical') || key.includes('medbay') || key.includes('sickbay')) return 'medical';
        if (key.includes('science') || key.includes('laboratory') || key.includes('research')) return 'science';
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
        const archetype = context.archetype || 'linear';
        const zoning = {
            // Sample 1: long central spine, repeated cabin rows and paired
            // functional spaces distributed along a conventional deck axis.
            linear: {
                cargo: 0.80, engineering: 0.86, crew: 0.50,
                social: 0.36, service: 0.66, medical: 0.38,
                science: 0.46, general: 0.54
            },
            // Sample 2: freighter zoning — bridge forward, habitation and
            // support midship, cargo/industrial spaces grouped toward the stern.
            freighter_zoning: {
                cargo: 0.84, engineering: 0.90, crew: 0.43,
                social: 0.34, service: 0.72, medical: 0.48,
                science: 0.56, general: 0.62
            },
            // Sample 3: communal hub amidships, with living and specialist
            // rooms distributed around the central gathering point.
            radial_hub: {
                cargo: 0.82, engineering: 0.90, crew: 0.50,
                social: 0.50, service: 0.76, medical: 0.38,
                science: 0.62, general: 0.50
            },
            compact: {
                cargo: 0.78, engineering: 0.84, crew: 0.24,
                social: 0.30, service: 0.70, medical: 0.42,
                science: 0.50, general: 0.72
            },
            linear_narrow: {
                cargo: 0.76, engineering: 0.86, crew: 0.38,
                social: 0.30, service: 0.62, medical: 0.40,
                science: 0.48, general: 0.56
            }
        };
        const ratios = zoning[archetype] || zoning.linear;
        let targetY = bounds && role !== 'general'
            ? bounds.y + bounds.h * (ratios[role] ?? 0.52) - room.h / 2
            : null;

        // Radial layouts distribute the first room groups above and below the
        // communal hub instead of stacking every room around the same midship band.
        // Side selection in MapPacker supplies the second axis (port/starboard).
        if (archetype === 'radial_hub' && bounds && role !== 'engineering' && role !== 'cargo') {
            const band = (context.index || 0) % 4;
            const radialRatio = [0.27, 0.73, 0.39, 0.61][band];
            targetY = bounds.y + bounds.h * radialRatio - room.h / 2;
        }

        if (role === 'engineering' && core) {
            targetY = core.y + (core.h - room.h) / 2;
        }
        if (role === 'cargo' && cargo.length) {
            const cargoCenter = cargo.reduce((sum, r) => sum + r.y + r.h / 2, 0) / cargo.length;
            const aftTarget = bounds ? bounds.y + bounds.h * ratios.cargo : cargoCenter;
            targetY = (cargoCenter * 0.65) + (aftTarget * 0.35) - room.h / 2;
        }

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
