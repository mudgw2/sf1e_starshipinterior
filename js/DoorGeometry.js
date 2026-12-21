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

    validateRoomDoor: function(room, corridors, reachableCorridors) {
        const door = room.door;
        if (!door) return {};
        if (![door.x, door.y, door.w, door.h].every(Number.isFinite) || door.w <= 0 || door.h <= 0) {
            return { error: 'invalid door geometry.' };
        }
        const touchesRoom = door.x <= room.x + room.w + 2 && door.x + door.w >= room.x - 2 &&
            door.y <= room.y + room.h + 2 && door.y + door.h >= room.y - 2;
        if (!touchesRoom) return { warning: 'door marker does not touch the room boundary.' };
        const connects = [...reachableCorridors].some(index => {
            const corridor = corridors[index];
            return door.x < corridor.x + corridor.w && door.x + door.w > corridor.x &&
                door.y < corridor.y + corridor.h && door.y + door.h > corridor.y;
        });
        return connects ? {} : { warning: 'door does not connect to the primary corridor network.' };
    }
};

if (typeof module !== 'undefined' && module.exports) module.exports = DoorGeometry;
