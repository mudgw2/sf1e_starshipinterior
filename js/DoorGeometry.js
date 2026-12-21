const DoorGeometry = {
    createRoomDoor: function(room, corridor, side) {
        return {
            x: side === 'left' ? corridor.x - 3 : corridor.x + corridor.w - 3,
            y: room.y + room.h / 2 - 10,
            w: 6,
            h: 20,
            orientation: 'vertical'
        };
    },

    getRoomDoors: function(room) {
        const doors = [];
        const add = door => {
            if (!door) return;
            const duplicate = doors.some(existing => existing === door ||
                ['x', 'y', 'w', 'h', 'orientation'].every(key => existing[key] === door[key]));
            if (!duplicate) doors.push(door);
        };
        if (Array.isArray(room?.doors)) room.doors.forEach(add);
        add(room?.door);
        return doors;
    },

    normalizeRoomDoor: function(room, door, clamp) {
        if (![door.x, door.y, door.w, door.h].every(Number.isFinite)) return door;
        const horizontal = door.orientation === 'horizontal' || (door.orientation !== 'vertical' && door.w >= door.h);
        if (horizontal) {
            door.x = clamp(door.x, room.x, room.x + room.w - door.w);
            const edgeY = Math.abs(door.y - room.y) <= Math.abs(door.y - (room.y + room.h)) ? room.y : room.y + room.h;
            door.y = edgeY - door.h / 2;
        } else {
            door.y = clamp(door.y, room.y, room.y + room.h - door.h);
            const edgeX = Math.abs(door.x - room.x) <= Math.abs(door.x - (room.x + room.w)) ? room.x : room.x + room.w;
            door.x = edgeX - door.w / 2;
        }
        return door;
    },

    normalizeRoomDoors: function(room, clamp) {
        this.getRoomDoors(room).forEach(door => this.normalizeRoomDoor(room, door, clamp));
        return this.getRoomDoors(room);
    },

    getReachableCorridorIndices: function(corridors, isValidRect) {
        return CorridorGeometry.getReachableCorridorIndices(corridors, isValidRect);
    },

    validateRoomDoor: function(room, corridors, reachableCorridors) {
        const doors = this.getRoomDoors(room);
        const errors = [];
        const warnings = [];
        doors.forEach((door, index) => {
            const label = doors.length > 1 ? `door ${index + 1}` : 'door';
            if (!door || ![door.x, door.y, door.w, door.h].every(Number.isFinite) || door.w <= 0 || door.h <= 0) {
                errors.push(`${label} has invalid geometry.`);
                return;
            }
            const touchesRoom = door.x <= room.x + room.w + 2 && door.x + door.w >= room.x - 2 &&
                door.y <= room.y + room.h + 2 && door.y + door.h >= room.y - 2;
            if (!touchesRoom) {
                warnings.push(`${label} marker does not touch the room boundary.`);
                return;
            }
            const connects = [...reachableCorridors].some(index => {
                const corridor = corridors[index];
                return door.x < corridor.x + corridor.w && door.x + door.w > corridor.x &&
                    door.y < corridor.y + corridor.h && door.y + door.h > corridor.y;
            });
            if (!connects) warnings.push(`${label} does not connect to the primary corridor network.`);
        });
        // Retain the legacy single-door fields while exposing all multi-door diagnostics.
        return {
            errors,
            warnings,
            error: errors[0] || null,
            warning: warnings[0] || null
        };
    }
};

if (typeof module !== 'undefined' && module.exports) module.exports = DoorGeometry;
