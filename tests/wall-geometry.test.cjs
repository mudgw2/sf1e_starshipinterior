const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'WallGeometry.js'), 'utf8');
const context = vm.createContext({ Math, Number, Array, Object });
vm.runInContext(source + '\n;globalThis.__WallGeometry = WallGeometry;', context);
const WallGeometry = context.__WallGeometry;

test('a room can expose multiple doorways on all four sides', () => {
    const room = {
        key: 'radial_hub', x: 100, y: 100, w: 160, h: 160,
        doors: [
            { x: 168, y: 94, w: 24, h: 12 },
            { x: 168, y: 254, w: 24, h: 12 },
            { x: 94, y: 168, w: 12, h: 24 },
            { x: 254, y: 168, w: 12, h: 24 }
        ]
    };
    const walls = WallGeometry.buildWalls([room], [], 6);
    const blocked = [
        walls.some(w => w.y1 === 100 && w.y2 === 100 && w.x1 < 192 && w.x2 > 168),
        walls.some(w => w.y1 === 260 && w.y2 === 260 && w.x1 < 192 && w.x2 > 168),
        walls.some(w => w.x1 === 100 && w.x2 === 100 && w.y1 < 192 && w.y2 > 168),
        walls.some(w => w.x1 === 260 && w.x2 === 260 && w.y1 < 192 && w.y2 > 168)
    ];
    assert.deepEqual(blocked, [false, false, false, false],
        'all four doorway openings must remain clear of room wall segments');
});

test('branch corridor junction cuts an opening through the primary corridor side wall', () => {
    const corridors = [
        { x: 80, y: 0, w: 20, h: 120 },
        { x: 100, y: 40, w: 80, h: 20 }
    ];
    const walls = WallGeometry.buildWalls([], corridors, 5);
    const blockedJunction = walls.some(w =>
        Math.abs(w.x1 - 100) < 0.01 && Math.abs(w.x2 - 100) < 0.01 &&
        Math.min(w.y1, w.y2) < 60 && Math.max(w.y1, w.y2) > 40
    );
    assert.equal(blockedJunction, false, 'no wall segment should cross the branch opening');
    assert.ok(walls.some(w => Math.abs(w.x1 - 80) < 0.01 && Math.abs(w.x2 - 80) < 0.01),
        'unconnected corridor boundary should remain walled');
});

test('room doorway and corridor junction both remain open', () => {
    const rooms = [{
        key: 'storage', x: 20, y: 40, w: 60, h: 40,
        door: { x: 77, y: 50, w: 6, h: 20, orientation: 'vertical' }
    }];
    const corridors = [
        { x: 80, y: 42, w: 20, h: 36 },
        { x: 100, y: 50, w: 80, h: 20 }
    ];
    const walls = WallGeometry.buildWalls(rooms, corridors, 5);
    const blocksRoomDoor = walls.some(w =>
        Math.abs(w.x1 - 80) < 0.01 && Math.abs(w.x2 - 80) < 0.01 &&
        Math.min(w.y1, w.y2) < 70 && Math.max(w.y1, w.y2) > 50
    );
    const blocksBranch = walls.some(w =>
        Math.abs(w.x1 - 100) < 0.01 && Math.abs(w.x2 - 100) < 0.01 &&
        Math.min(w.y1, w.y2) < 70 && Math.max(w.y1, w.y2) > 50
    );
    assert.equal(blocksRoomDoor, false);
    assert.equal(blocksBranch, false);
});

test('perpendicular corridor crossings remove wall segments on both crossing boundaries', () => {
    const corridors = [
        { x: 40, y: 0, w: 20, h: 100 },
        { x: 0, y: 40, w: 100, h: 20 }
    ];
    const walls = WallGeometry.buildWalls([], corridors, 5);
    const crossesVerticalWall = walls.some(w =>
        Math.abs(w.x1 - 40) < 0.01 && Math.abs(w.x2 - 40) < 0.01 &&
        Math.min(w.y1, w.y2) < 60 && Math.max(w.y1, w.y2) > 40
    );
    const crossesHorizontalWall = walls.some(w =>
        Math.abs(w.y1 - 40) < 0.01 && Math.abs(w.y2 - 40) < 0.01 &&
        Math.min(w.x1, w.x2) < 60 && Math.max(w.x1, w.x2) > 40
    );
    assert.equal(crossesVerticalWall, false);
    assert.equal(crossesHorizontalWall, false);
});

test('side corridor joining flush to a corridor edge has no blocking end wall', () => {
    const corridors = [
        { x: 80, y: 0, w: 20, h: 120 },
        { x: 48, y: 40, w: 32, h: 20 }
    ];
    const walls = WallGeometry.buildWalls([], corridors, 5);
    const blocksSidePassage = walls.some(w =>
        Math.abs(w.x1 - 80) < 0.01 && Math.abs(w.x2 - 80) < 0.01 &&
        Math.min(w.y1, w.y2) < 60 && Math.max(w.y1, w.y2) > 40
    );
    assert.equal(blocksSidePassage, false, 'the full side passage must be open');
});

test('overlapping corridor rectangles do not leave internal seam walls', () => {
    const corridors = [
        { x: 80, y: 0, w: 32, h: 120 },
        { x: 96, y: 40, w: 80, h: 32 }
    ];
    const walls = WallGeometry.buildWalls([], corridors, 5);
    const internalSeam = walls.some(w =>
        (Math.abs(w.x1 - 96) < 0.01 && Math.abs(w.x2 - 96) < 0.01) ||
        (Math.abs(w.y1 - 40) < 0.01 && Math.abs(w.y2 - 40) < 0.01)
    );
    assert.equal(internalSeam, false, 'overlap boundaries must not be drawn as interior walls');
});


test('power core doorway opening spans both corridor end and room wall', () => {
    const coreY = 160;
    const corridor = { x: 80, y: 20, w: 64, h: coreY - 20 };
    const room = {
        key: 'power_core', x: 48, y: coreY, w: 128, h: 96,
        door: { x: 100, y: coreY - 6, w: 24, h: 12, orientation: 'horizontal' }
    };
    const walls = WallGeometry.buildWalls([room], [corridor], 6);
    const blocksCorridorEnd = walls.some(w =>
        Math.abs(w.y1 - coreY) < 0.01 && Math.abs(w.y2 - coreY) < 0.01 &&
        Math.min(w.x1, w.x2) < 124 && Math.max(w.x1, w.x2) > 100
    );
    const blocksCoreDoor = walls.some(w =>
        Math.abs(w.y1 - coreY) < 0.01 && Math.abs(w.y2 - coreY) < 0.01 &&
        Math.min(w.x1, w.x2) < 124 && Math.max(w.x1, w.x2) > 100
    );
    assert.equal(blocksCorridorEnd, false, 'corridor end must remain open across the power core doorway');
    assert.equal(blocksCoreDoor, false, 'power core top wall must not cross the doorway');
});
