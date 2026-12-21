const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.resolve(__dirname, '../js/LayoutGeometry.js'), 'utf8');
const context = vm.createContext({ module: { exports: {} } });
vm.runInContext(source, context);
const LayoutGeometry = context.module.exports;

test('optional ordinary room catalog includes the eight non-bay menu selections', () => {
    assert.deepEqual(
        Object.keys(LayoutGeometry.optionalRoomDefinitions).sort(),
        [
            'captains_quarters', 'galley', 'mess_hall', 'observation_lounge',
            'officer_quarters', 'storage_room', 'utility_room', 'washroom'
        ].sort()
    );
});

test('ordinary optional rooms use 10 by 10 foot grid footprints', () => {
    const rooms = LayoutGeometry.getOptionalRooms([
        'galley', 'mess_hall', 'washroom', 'utility_room',
        'storage_room', 'observation_lounge'
    ]);
    assert.equal(rooms.length, 6);
    for (const room of rooms) {
        assert.equal(room.w, 64);
        assert.equal(room.h, 64);
        assert.equal(room.optional, true);
    }
});

test('quarters use 10 by 20 foot footprints', () => {
    const rooms = LayoutGeometry.getOptionalRooms([
        'captains_quarters', 'officer_quarters'
    ]);
    assert.equal(rooms.length, 2);
    for (const room of rooms) {
        assert.equal(room.w, 64);
        assert.equal(room.h, 128);
    }
});

test('optional room selection ignores unknown and duplicate keys', () => {
    const rooms = LayoutGeometry.getOptionalRooms([
        'galley', 'galley', 'not_a_room'
    ]);
    assert.equal(rooms.length, 1);
    assert.equal(rooms[0].key, 'optional_galley');
});
