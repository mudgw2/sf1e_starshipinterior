const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const context = vm.createContext({ console, Math, Number, Set, Map, Array, Object, Error });
for (const dependency of ['CorridorGeometry.js', 'SpatialIndex.js', 'RoomPlacement.js', 'DoorGeometry.js']) {
    const dependencySource = fs.readFileSync(path.join(root, 'js', dependency), 'utf8');
    vm.runInContext(dependencySource, context);
}
const source = fs.readFileSync(path.join(root, 'js/MapPacker.js'), 'utf8');
vm.runInContext(source + '\n;globalThis.__MapPacker = MapPacker;', context);
const MapPacker = context.__MapPacker;
vm.runInContext('globalThis.__RoomPlacement = RoomPlacement;', context);
const RoomPlacement = context.__RoomPlacement;

test('ship frame baseline data is structurally valid', () => {
    const frames = JSON.parse(fs.readFileSync(path.join(root, 'data/starship_base_frames.json'), 'utf8'));
    assert.ok(Array.isArray(frames) && frames.length > 0, 'expected at least one ship frame');
    const names = new Set();
    for (const frame of frames) {
        assert.equal(typeof frame.name, 'string');
        assert.ok(frame.name.trim().length > 0);
        assert.ok(!names.has(frame.name), 'duplicate frame name: ' + frame.name);
        names.add(frame.name);
        for (const field of ['hp', 'hpIncrement', 'ct', 'expansionBays', 'minCrew', 'maxCrew', 'costBP']) {
            assert.ok(Number.isFinite(frame[field]) && frame[field] >= 0, frame.name + ': invalid ' + field);
        }
        assert.ok(frame.mounts && ['forward', 'port', 'starboard', 'aft', 'turret'].every(k => Array.isArray(frame.mounts[k])));
    }
});

test('component and layout baseline definitions are structurally valid', () => {
    const components = JSON.parse(fs.readFileSync(path.join(root, 'data/components.json'), 'utf8'));
    const layouts = JSON.parse(fs.readFileSync(path.join(root, 'data/layouts.json'), 'utf8'));
    assert.ok(Object.keys(components.expansion_bays || {}).length > 0);
    for (const [key, bay] of Object.entries(components.expansion_bays)) {
        assert.ok(typeof bay.name === 'string' && bay.name.length > 0, key + ': missing name');
        assert.ok(Array.isArray(bay.min_grid) && bay.min_grid.length === 2);
        assert.ok(bay.min_grid.every(v => Number.isInteger(v) && v > 0), key + ': invalid min_grid');
        assert.ok(Number.isInteger(bay.bays_required) && bay.bays_required > 0, key + ': invalid bay cost');
    }
    assert.ok(Object.keys(layouts).length > 0);
    for (const [key, layout] of Object.entries(layouts)) {
        assert.ok(layout.name && layout.description && layout.hallway_style, key + ': incomplete layout');
    }
});

test('room packing places fitting rooms and is deterministic for a fixed seed', () => {
    const rooms = [
        { key: 'engineering', label: 'Engineering', w: 40, h: 40, mandatory: true },
        { key: 'science_lab', label: 'Science Lab', w: 40, h: 40 }
    ];
    const corridor = { x: 90, y: 0, w: 20, h: 200 };
    const bounds = { x: 0, y: 0, w: 200, h: 200 };
    const first = MapPacker.packRooms(rooms, corridor, bounds, 6, 1234, 0);
    const second = MapPacker.packRooms(rooms, corridor, bounds, 6, 1234, 0);
    const positions = result => result.map(r => [r.key, r.x, r.y]);
    assert.deepEqual(positions(first), positions(second));
    assert.equal(first.length, 2);
    assert.deepEqual(first.unplacedRooms, []);
});

test('room packing explicitly reports a room that cannot fit', () => {
    const packed = MapPacker.packRooms(
        [{ key: 'oversized', label: 'Oversized room', w: 500, h: 500 }],
        { x: 90, y: 0, w: 20, h: 200 },
        { x: 0, y: 0, w: 200, h: 200 },
        6, 7, 0
    );
    assert.equal(packed.length, 0);
    assert.equal(packed.unplacedRooms.length, 1);
    assert.equal(packed.unplacedRooms[0].key, 'oversized');
});

test('layout validation detects overlapping rooms', () => {
    const report = MapPacker.validateLayout({
        frame: { x: 0, y: 0, w: 300, h: 200 },
        rooms: [
            { key: 'bridge', x: 10, y: 10, w: 80, h: 60 },
            { key: 'engineering', x: 50, y: 30, w: 80, h: 60 }
        ],
        corridors: [],
        walls: []
    });
    assert.ok(report.errors.some(message => message.includes('overlaps')));
});

test('layout repair resolves a simple room overlap and preserves valid bounds', () => {
    const map = {
        frame: { x: 0, y: 0, w: 300, h: 200 },
        gridScale: 32,
        rooms: [
            { key: 'bridge', label: 'Bridge', x: 10, y: 10, w: 60, h: 50 },
            { key: 'science_lab', label: 'Science Lab', x: 10, y: 10, w: 60, h: 50 }
        ],
        corridors: [],
        walls: []
    };
    const report = MapPacker.repairLayout(map);
    assert.equal(report.unfixable.length, 0);
    const validation = MapPacker.validateLayout(map);
    assert.equal(validation.errors.length, 0, validation.errors.join('; '));
});


test('layout validation warns when a room door does not reach a corridor', () => {
    const report = MapPacker.validateLayout({
        frame: { x: 0, y: 0, w: 300, h: 200 },
        rooms: [{
            key: 'engineering', label: 'Engineering',
            x: 10, y: 10, w: 60, h: 50,
            door: { x: 68, y: 25, w: 6, h: 20, orientation: 'vertical' }
        }],
        corridors: [{ x: 150, y: 0, w: 20, h: 200 }],
        walls: []
    });
    assert.ok(report.warnings.some(message => message.includes('not connected to any corridor')));
});

test('layout validation accepts a door that intersects a corridor', () => {
    const report = MapPacker.validateLayout({
        frame: { x: 0, y: 0, w: 300, h: 200 },
        rooms: [{
            key: 'engineering', label: 'Engineering',
            x: 80, y: 20, w: 60, h: 50,
            door: { x: 137, y: 35, w: 6, h: 20, orientation: 'vertical' }
        }],
        corridors: [{ x: 140, y: 0, w: 20, h: 200 }],
        walls: []
    });
    assert.equal(report.warnings.length, 0, report.warnings.join('; '));
});


test('layout validation checks airlock, closet, and weapon mount geometry', () => {
    const report = MapPacker.validateLayout({
        frame: { x: 0, y: 0, w: 300, h: 200 },
        rooms: [], corridors: [], walls: [],
        airlocks: [{ x: 1, y: 2, w: 16, h: 10, side: 'bow' }],
        airlockChambers: [{
            x: 20, y: 20, w: 28, h: 22, side: 'bow',
            innerHatch: { x: 29, y: 40, w: 14, h: 4 }
        }],
        storageClosets: [{
            x: 60, y: 20, w: 20, h: 20,
            door: { x: 78, y: 25, w: 3, h: 10 }
        }],
        weaponMounts: [{
            x: 100, y: 2, w: 12, h: 6, cx: 106, cy: 5,
            anchorX: 106, anchorY: 5, arc: 'forward', label: 'Light Laser'
        }]
    });
    assert.equal(report.errors.length, 0, report.errors.join('; '));
    assert.equal(report.warnings.length, 0, report.warnings.join('; '));
});

test('layout validation reports malformed auxiliary geometry', () => {
    const report = MapPacker.validateLayout({
        frame: { x: 0, y: 0, w: 300, h: 200 },
        rooms: [], corridors: [], walls: [],
        airlocks: [{ x: 0, y: 0, w: -1, h: 10, side: 'port' }],
        airlockChambers: [{
            x: 20, y: 20, w: 28, h: 22,
            innerHatch: { x: 10, y: 10, w: 0, h: 4 }
        }],
        storageClosets: [{ x: 60, y: 20, w: 20, h: 20, door: { x: 1, y: 1, w: 3, h: 10 } }],
        weaponMounts: [{ x: 100, y: 2, w: 12, h: 6, arc: 'unknown' }]
    });
    assert.ok(report.errors.length >= 2, report.errors.join('; '));
    assert.ok(report.warnings.some(message => message.includes('unknown firing arc')));
});


test('spatial index returns unique nearby rectangles and excludes distant rectangles', () => {
    const index = MapPacker.createSpatialIndex(100);
    const near = { x: 90, y: 90, w: 30, h: 30 };
    const far = { x: 500, y: 500, w: 20, h: 20 };
    index.insert(near);
    index.insert(far);
    const results = index.query({ x: 110, y: 110, w: 10, h: 10 }, 5);
    assert.equal(results.length, 1);
    assert.equal(results[0], near);
});

test('indexed room packing preserves non-overlapping placement', () => {
    const rooms = Array.from({ length: 24 }, (_, i) => ({
        key: 'room_' + i, w: 30 + (i % 3) * 5, h: 28 + (i % 4) * 4
    }));
    const packed = MapPacker.packRooms(
        rooms, { x: 180, y: 0, w: 24, h: 600 },
        { x: 0, y: 0, w: 400, h: 600 }, 6, 9182, 0
    );
    for (let i = 0; i < packed.length; i++) {
        for (let j = i + 1; j < packed.length; j++) {
            assert.equal(MapPacker.rectsOverlap(packed[i], packed[j], 6), false,
                packed[i].key + ' overlaps ' + packed[j].key);
        }
    }
});


test('hull point parsing is cached and shared geometry is immutable', () => {
    const geometrySource = fs.readFileSync(path.join(root, 'js/MapGeometry.js'), 'utf8');
    const geometryContext = vm.createContext({ console, Math, Number, Map, Object, Array });
    vm.runInContext(geometrySource + '\\n;globalThis.__MapGeometry = MapGeometry;', geometryContext);
    const geometry = geometryContext.__MapGeometry;

    const first = geometry.getHullPoints('Medium', 'explorer', 'linear');
    const second = geometry.getHullPoints('Medium', 'explorer', 'linear');
    assert.strictEqual(second, first, 'identical hull definitions should reuse cached points');
    assert.ok(Object.isFrozen(first));
    assert.ok(first.every(point => Object.isFrozen(point)));
    assert.notStrictEqual(
        geometry.getHullPoints('Tiny', 'fighter', 'linear'),
        first,
        'different hull definitions must not share point arrays'
    );
});


test('hull rectangle containment rejects concave boundary intrusions between corners', () => {
    const geometrySource = fs.readFileSync(path.join(root, 'js/MapGeometry.js'), 'utf8');
    const geometryContext = vm.createContext({ console, Math, Number, Map, Object, Array });
    vm.runInContext(geometrySource + '\\n;globalThis.__MapGeometry = MapGeometry;', geometryContext);
    const geometry = geometryContext.__MapGeometry;

    // A rectangular hull with a narrow inward notch. The test rectangle's
    // corners remain inside, but the notch vertex intrudes into its interior.
    geometry.getHullPoints = () => [
        { x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 },
        { x: 0, y: 100 }, { x: 0, y: 70 }, { x: 45, y: 70 },
        { x: 45, y: 40 }, { x: 55, y: 40 }, { x: 55, y: 70 },
        { x: 0, y: 70 }
    ];
    const frame = { x: 0, y: 0, w: 100, h: 100 };
    assert.equal(
        geometry.rectInsideHull({ x: 40, y: 45, w: 20, h: 20 }, frame, 0, 0, 'Medium', 'explorer', 'linear'),
        false
    );
});

test('hull rectangle containment accepts a rectangle fully within a convex hull', () => {
    const geometrySource = fs.readFileSync(path.join(root, 'js/MapGeometry.js'), 'utf8');
    const geometryContext = vm.createContext({ console, Math, Number, Map, Object, Array });
    vm.runInContext(geometrySource + '\\n;globalThis.__MapGeometry = MapGeometry;', geometryContext);
    const geometry = geometryContext.__MapGeometry;
    geometry.getHullPoints = () => [
        { x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }
    ];
    assert.equal(
        geometry.rectInsideHull({ x: 20, y: 20, w: 30, h: 30 }, { x: 0, y: 0, w: 100, h: 100 }, 0, 0, 'Medium', 'explorer', 'linear'),
        true
    );
});

test('geometry preflight accepts bays that fit beside the corridor', () => {
    const constraints = require('../js/GenerationConstraints.js');
    const result = constraints.validateBayGeometry(
        { grid_width: 12, grid_length: 20 },
        [{ key: 'medical', quantity: 1 }],
        'linear',
        { medical: { name: 'Medical Bay', min_grid: [4, 6] } }
    );
    assert.equal(result.valid, true);
    assert.equal(result.sideWidth, 4);
    assert.equal(result.usableLength, 18);
});

test('geometry preflight rejects bays wider than the available side of the frame', () => {
    const constraints = require('../js/GenerationConstraints.js');
    const result = constraints.validateBayGeometry(
        { grid_width: 8, grid_length: 12 },
        [{ key: 'hangar', quantity: 1 }],
        'linear',
        { hangar: { name: 'Hangar Bay', min_grid: [4, 4] } }
    );
    assert.equal(result.valid, false);
    assert.match(result.errors[0], /only 2 grids beside the corridor/);
});

test('geometry preflight rejects bays longer than the usable frame length', () => {
    const constraints = require('../js/GenerationConstraints.js');
    const result = constraints.validateBayGeometry(
        { grid_width: 12, grid_length: 8 },
        [{ key: 'cargo', quantity: 1 }],
        'linear_narrow',
        { cargo: { name: 'Cargo Hold', min_grid: [3, 7] } }
    );
    assert.equal(result.valid, false);
    assert.match(result.errors[0], /only 6 usable grids along its length/);
});

test('geometry preflight ignores unselected bays and validates malformed dimensions', () => {
    const constraints = require('../js/GenerationConstraints.js');
    const ignored = constraints.validateBayGeometry(
        { grid_width: 8, grid_length: 12 },
        [{ key: 'missing', quantity: 0 }],
        'linear',
        {}
    );
    assert.equal(ignored.valid, true);
    const malformed = constraints.validateBayGeometry(
        { grid_width: 8, grid_length: 12 },
        [{ key: 'bad', quantity: 1 }],
        'linear',
        { bad: { name: 'Bad Bay', min_grid: [0, -1] } }
    );
    assert.equal(malformed.valid, false);
    assert.match(malformed.errors[0], /must be positive grid values/);
});


test('corridor normalization merges overlapping and adjacent collinear segments', () => {
    const input = [
        { x: 10, y: 0, w: 32, h: 40 },
        { x: 10, y: 36, w: 32, h: 24 },
        { x: 42, y: 10, w: 20, h: 12 },
        { x: 60, y: 10, w: 16, h: 12 },
        { x: 100, y: 100, w: 0, h: 20 }
    ];
    const normalized = MapPacker.normalizeCorridors(input);
    assert.deepEqual(normalized, [
        { x: 10, y: 0, w: 32, h: 60 },
        { x: 42, y: 10, w: 34, h: 12 }
    ]);
    assert.equal(input.length, 5, 'normalization must not mutate source data');
});

test('corridor normalization preserves perpendicular junctions', () => {
    const normalized = MapPacker.normalizeCorridors([
        { x: 40, y: 0, w: 32, h: 100 },
        { x: 0, y: 34, w: 112, h: 32 }
    ]);
    assert.equal(normalized.length, 2);
    assert.deepEqual(normalized, [
        { x: 40, y: 0, w: 32, h: 100 },
        { x: 0, y: 34, w: 112, h: 32 }
    ]);
});


test('room placement stays deterministic and respects assigned vertical bands', () => {
    const rooms = [
        { key: 'bridge', x: 160, y: 0, w: 128, h: 96 },
        { key: 'life_support', label: 'Life Support', w: 64, h: 64, preferSide: 'left' },
        { key: 'medical_bay', label: 'Medical Bay', w: 64, h: 64, preferSide: 'right' },
        { key: 'cargo_hold', label: 'Cargo Hold', w: 64, h: 64, preferSide: 'left' },
        { key: 'computer_core', label: 'Computer Core', w: 64, h: 64, preferSide: 'right' }
    ];
    const bounds = { x: 0, y: 0, w: 448, h: 640 };
    const corridor = { x: 192, y: 128, w: 64, h: 384 };
    const first = MapPacker.packRooms(rooms, corridor, bounds, 8, 4242, 0);
    const second = MapPacker.packRooms(rooms, corridor, bounds, 8, 4242, 0);
    assert.deepEqual(
        first.map(({ key, x, y }) => ({ key, x, y })),
        second.map(({ key, x, y }) => ({ key, x, y }))
    );
    assert.equal(first.unplacedRooms.length, 0);
    const centers = first.map(room => room.y + room.h / 2);
    assert.ok(new Set(centers).size >= 3, 'rooms should not collapse into the same vertical band');
    for (const room of first) {
        assert.ok(room.x >= bounds.x && room.x + room.w <= bounds.x + bounds.w);
        assert.ok(room.y >= bounds.y && room.y + room.h <= bounds.y + bounds.h);
    }
});


test('layout validation warns when a room door reaches only a disconnected corridor', () => {
    const report = MapPacker.validateLayout({
        frame: { x: 0, y: 0, w: 400, h: 240 },
        rooms: [{
            key: 'science_lab', label: 'Science Lab',
            x: 250, y: 30, w: 60, h: 50,
            door: { x: 247, y: 45, w: 6, h: 20, orientation: 'vertical' }
        }],
        corridors: [
            { x: 180, y: 0, w: 24, h: 240 },
            { x: 260, y: 0, w: 24, h: 120 }
        ],
        walls: []
    });
    assert.ok(report.warnings.some(message => message.includes('disconnected from the primary corridor network')));
    assert.ok(report.warnings.some(message => message.includes('does not connect to the primary corridor network')));
});

test('layout validation accepts rooms connected through a corridor junction', () => {
    const report = MapPacker.validateLayout({
        frame: { x: 0, y: 0, w: 400, h: 240 },
        rooms: [{
            key: 'science_lab', label: 'Science Lab',
            x: 250, y: 30, w: 60, h: 50,
            door: { x: 247, y: 45, w: 6, h: 20, orientation: 'vertical' }
        }],
        corridors: [
            { x: 180, y: 0, w: 24, h: 240 },
            { x: 190, y: 60, w: 80, h: 24 }
        ],
        walls: []
    });
    assert.equal(report.warnings.length, 0, report.warnings.join('; '));
});


test('layout generation pipeline runs build, repair, and validation in order', () => {
    const generationSource = fs.readFileSync(path.join(root, 'js/LayoutGeneration.js'), 'utf8');
    const generationContext = vm.createContext({ console, Math, Number, Set, Array, Object, Error });
    vm.runInContext(generationSource + '\n;globalThis.__LayoutGeneration = LayoutGeneration;', generationContext);
    const generation = generationContext.__LayoutGeneration;
    const calls = [];
    let clock = 100;
    const map = {
        rooms: [{ key: 'bridge' }, { key: 'engineering' }],
        corridors: [{ x: 0, y: 0, w: 10, h: 20 }],
        walls: [{ x1: 0, y1: 0, x2: 10, y2: 0 }],
        placementFailures: []
    };
    const result = generation.generate({
        buildArgs: ['explorer', ['medical_bay']],
        buildLayoutData: (...args) => { calls.push(['build', ...args]); return map; },
        repairLayout: value => { calls.push(['repair', value]); return { repaired: 1 }; },
        validateLayout: value => { calls.push(['validate', value]); return { errors: [], warnings: ['note'] }; },
        now: () => { clock += 5; return clock; }
    });
    assert.deepEqual(calls.map(call => call[0]), ['build', 'repair', 'validate']);
    assert.deepEqual(calls[0].slice(1), ['explorer', ['medical_bay']]);
    assert.strictEqual(result, map);
    assert.deepEqual(result.autoRepair, { repaired: 1 });
    assert.deepEqual(result.validation, { errors: [], warnings: ['note'] });
    assert.equal(result.generationStats.layoutMs, 5);
    assert.equal(result.generationStats.repairMs, 5);
    assert.equal(result.generationStats.validationMs, 5);
    assert.equal(result.generationStats.roomCount, 2);
    assert.equal(result.generationStats.corridorCount, 1);
    assert.equal(result.generationStats.wallCount, 1);
    assert.equal(result.generationStats.validationWarningCount, 1);
});

test('layout generation rejects missing pipeline dependencies', () => {
    const generationSource = fs.readFileSync(path.join(root, 'js/LayoutGeneration.js'), 'utf8');
    const generationContext = vm.createContext({ console, Math, Number, Set, Array, Object, Error });
    vm.runInContext(generationSource + '\n;globalThis.__LayoutGeneration = LayoutGeneration;', generationContext);
    assert.throws(() => generationContext.__LayoutGeneration.generate({}), /requires buildLayoutData/);
});


test('frame configuration resolves frame metadata and grid overrides', () => {
    const source = fs.readFileSync(path.join(root, 'js/FrameConfiguration.js'), 'utf8');
    const context = vm.createContext({ console, Math, Number, Set, Array, Object, Error });
    vm.runInContext(source + '\n;globalThis.__FrameConfiguration = FrameConfiguration;', context);
    const config = context.__FrameConfiguration.getFrameConfig('Atlas', {
        baseFrames: [{
            name: 'Atlas', size: 'Huge', expansionBays: 5, minCrew: 10, maxCrew: 80,
            mounts: { forward: ['heavy'] }, special: ''
        }],
        componentFrames: { atlas: { grid_width: 22, grid_length: 38 } },
        normalizeKey: value => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''),
        getFrameFamily: () => 'explorer'
    });
    assert.equal(config.grid_width, 22);
    assert.equal(config.grid_length, 38);
    assert.equal(config.maxBays, 5);
    assert.equal(config.multiDeck, true);
    assert.equal(config.maxCrew, 80);
    assert.equal(config.isDrone, false);
    assert.deepEqual(config.mounts.forward, ['heavy']);
});

test('frame configuration applies safe defaults and unlimited bay capacity', () => {
    const source = fs.readFileSync(path.join(root, 'js/FrameConfiguration.js'), 'utf8');
    const context = vm.createContext({ console, Math, Number, Set, Array, Object, Error });
    vm.runInContext(source + '\n;globalThis.__FrameConfiguration = FrameConfiguration;', context);
    const config = context.__FrameConfiguration.getFrameConfig('Tiny Drone', {
        baseFrames: [{ name: 'Tiny Drone', size: 'Tiny', minCrew: 0, maxCrew: 0, special: 'Unlimited expansion bays; no life support' }],
        componentFrames: {},
        normalizeKey: () => 'tiny_drone',
        getFrameFamily: () => 'drone'
    });
    assert.equal(config.grid_width, 8);
    assert.equal(config.grid_length, 12);
    assert.equal(config.maxBays, 999);
    assert.equal(config.isDrone, true);
});

test('crew quarters sizing preserves tier and crew thresholds', () => {
    const source = fs.readFileSync(path.join(root, 'js/FrameConfiguration.js'), 'utf8');
    const context = vm.createContext({ console, Math, Number, Set, Array, Object, Error });
    vm.runInContext(source + '\n;globalThis.__FrameConfiguration = FrameConfiguration;', context);
    const sizing = context.__FrameConfiguration.crewQuartersGrid;
    const options = { normalizeKey: value => String(value || '').toLowerCase() };
    assert.deepEqual(sizing(2, 'Small', 'common', options), [2, 2]);
    assert.deepEqual(sizing(20, 'Medium', 'good', options), [4, 3]);
    assert.deepEqual(sizing(80, 'Large', 'luxurious', options), [6, 4]);
    assert.equal(sizing(0, 'Large', 'good', options), null);
});


test('layout geometry builds a basic frame without DOM or controller state', () => {
    const source = fs.readFileSync(path.join(root, 'js/LayoutGeometry.js'), 'utf8');
    const context = vm.createContext({ console, Math, Number, Set, Array, Object, Error });
    vm.runInContext(source + '\n;globalThis.__LayoutGeometry = LayoutGeometry;', context);
    const geometry = context.__LayoutGeometry;
    const result = geometry.buildLayoutData('Scout', [], 900, 'linear', 1, 'good', {
        getFrameConfig: () => ({
            grid_width: 10, grid_length: 16, size: 'Small', family: 'light',
            multiDeck: false, isDrone: true, maxBays: 0, mounts: {},
            frameName: 'Scout', minCrew: 0, maxCrew: 0
        }),
        componentsData: { mandatory_rooms: {}, expansion_bays: {}, frames: {} },
        activeDeck: 1,
        bayDeckAffinity: {},
        crewQuartersGrid: () => null,
        layoutSeed: 123,
        layoutRevision: 0,
        showHull: true,
        shipName: 'Scout',
        MapGeometry: {
            normalizeKey: value => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''),
            buildWalls: () => [],
            buildAirlocks: () => ({ airlocks: [], airlockChambers: [], spurs: [] }),
            buildStorageClosets: () => [],
            buildWeaponMounts: () => [],
            computeRequiredHullPadding: (frame, corridors, rooms, size, family, archetype, padX, padY) => ({ padX, padY })
        },
        MapPacker: {
            normalizeCorridors: corridors => corridors,
            packRooms: () => []
        }
    });
    assert.equal(result.frame.w, 320);
    assert.equal(result.frame.h, 512);
    assert.equal(result.rooms.length, 2);
    assert.deepEqual(result.rooms.map(room => room.key), ['bridge', 'power_core']);
    assert.equal(result.canvasDimensions.width >= 320, true);
    assert.equal(result.showHull, true);
});


test('auxiliary structures module exposes airlock, storage, and mount builders', () => {
    const source = fs.readFileSync(path.join(root, 'js/AuxiliaryStructures.js'), 'utf8');
    const context = vm.createContext({ console, Math, Number, Set, Array, Object, Error });
    vm.runInContext(source + '\n;globalThis.__AuxiliaryStructures = AuxiliaryStructures;', context);
    const auxiliary = context.__AuxiliaryStructures;
    assert.equal(typeof auxiliary.buildAirlocks, 'function');
    assert.equal(typeof auxiliary.buildStorageClosets, 'function');
    assert.equal(typeof auxiliary.buildWeaponMounts, 'function');
    const mounts = auxiliary.buildWeaponMounts(
        { x: 0, y: 0, w: 100, h: 200 },
        { forward: ['light', 'heavy'], aft: [], port: [], starboard: [], turret: [] },
        20, 20, 'Medium', 'standard', 'linear',
        { getHullEdgePoint: (frame, px, py, size, family, archetype, axis, percent, edge) => ({ x: percent, y: edge === 'min' ? 0 : 200, angle: 0 }) }
    );
    assert.equal(mounts.length, 2);
    assert.equal(mounts[0].arc, 'forward');
    assert.equal(mounts[1].label, 'heavy');
});


test('hull geometry module parses cached polygon points and resolves hull edges', () => {
    const source = fs.readFileSync(path.join(root, 'js/HullGeometry.js'), 'utf8');
    const context = vm.createContext({ console, Math, Number, Set, Array, Object, Error, Map });
    vm.runInContext(source + '\n;globalThis.__HullGeometry = HullGeometry;', context);
    const hull = context.__HullGeometry;
    const points = hull.getHullPoints('Medium', 'explorer', 'linear');
    assert.ok(points.length >= 8);
    assert.strictEqual(hull.getHullPoints('Medium', 'explorer', 'linear'), points);
    const frame = { x: 100, y: 120, w: 320, h: 480 };
    const boundary = hull.getHullBoundary(frame, 120, 140, 'Medium', 'explorer', 'linear');
    assert.ok(boundary.bow.y < frame.y);
    assert.ok(boundary.aft.y > frame.y + frame.h);
    const edge = hull.getHullEdgePoint(frame, 120, 140, 'Medium', 'explorer', 'linear', 'x', 50, 'min');
    assert.ok(edge && Number.isFinite(edge.x) && Number.isFinite(edge.y));
    assert.equal(hull.rectInsideHull({ x: 220, y: 300, w: 40, h: 40 }, frame, 120, 140, 'Medium', 'explorer', 'linear'), true);
});

test('hull geometry computes additional padding for exterior structures', () => {
    const source = fs.readFileSync(path.join(root, 'js/HullGeometry.js'), 'utf8');
    const context = vm.createContext({ console, Math, Number, Set, Array, Object, Error, Map });
    vm.runInContext(source + '\n;globalThis.__HullGeometry = HullGeometry;', context);
    const hull = context.__HullGeometry;
    const frame = { x: 200, y: 200, w: 320, h: 480 };
    const result = hull.computeRequiredHullPadding(frame, [], [], 'Medium', 'explorer', 'linear', 10, 10, 32);
    assert.ok(result.padX >= 96);
    assert.ok(result.padY >= 100);
});


test('wall geometry preserves room boundaries and clips door openings', () => {
    const source = fs.readFileSync(path.join(root, 'js/WallGeometry.js'), 'utf8');
    const context = vm.createContext({ console, Math, Number, Set, Array, Object, Error });
    vm.runInContext(source + '\\n;globalThis.__WallGeometry = WallGeometry;', context);
    const walls = context.__WallGeometry.buildWalls([
        { x: 20, y: 20, w: 100, h: 80, door: { x: 55, y: 97, w: 30, h: 6 } }
    ], [], 5);
    assert.ok(walls.some(w => w.x1 === 20 && w.y1 === 20 && w.x2 === 120 && w.y2 === 20));
    assert.ok(!walls.some(w => w.y1 === 100 && w.x1 < 85 && w.x2 > 55));
    assert.ok(walls.some(w => w.y1 === 100 && w.x2 === 55));
    assert.ok(walls.some(w => w.y1 === 100 && w.x1 === 85));
});

test('wall geometry clips corridor intersections and omits spur boundary walls', () => {
    const source = fs.readFileSync(path.join(root, 'js/WallGeometry.js'), 'utf8');
    const context = vm.createContext({ console, Math, Number, Set, Array, Object, Error });
    vm.runInContext(source + '\\n;globalThis.__WallGeometry = WallGeometry;', context);
    const wall = { x1: 0, y1: 50, x2: 100, y2: 50, thickness: 5 };
    const clipped = context.__WallGeometry.clipWallAgainstCorridors(wall, [
        { x: 30, y: 40, w: 20, h: 20 },
        { x: 60, y: 40, w: 20, h: 20, isSpur: true }
    ], null);
    assert.deepEqual(clipped.map(segment => [segment.x1, segment.x2]), [[0, 30], [50, 100]]);
});


test('door geometry creates, normalizes, and validates room doors', () => {
    const source = fs.readFileSync(path.join(root, 'js/DoorGeometry.js'), 'utf8');
    const context = vm.createContext({ console, Math, Number, Set, Array, Object, Error });
    vm.runInContext(source + '\\n;globalThis.__DoorGeometry = DoorGeometry;', context);
    const doors = context.__DoorGeometry;
    const room = { x: 20, y: 30, w: 80, h: 60 };
    const door = doors.createRoomDoor(room, { x: 100, y: 0, w: 20, h: 200 }, 'right');
    assert.deepEqual(door, { x: 117, y: 50, w: 6, h: 20, orientation: 'vertical' });
    doors.normalizeRoomDoor(room, door, (v, min, max) => Math.max(min, Math.min(v, max)));
    assert.equal(door.x, 97);
    assert.equal(door.y, 50);
    const corridors = [{ x: 100, y: 0, w: 20, h: 200 }, { x: 120, y: 80, w: 30, h: 20 }];
    const reachable = doors.getReachableCorridorIndices(corridors, r =>
        r && [r.x, r.y, r.w, r.h].every(Number.isFinite) && r.w > 0 && r.h > 0
    );
    assert.deepEqual([...reachable], [0, 1]);
    const validDoor = doors.validateRoomDoor(room, corridors, reachable);
    assert.deepEqual(validDoor.errors, []);
    assert.deepEqual(validDoor.warnings, []);
    assert.equal(validDoor.error, null);
    assert.equal(validDoor.warning, null);
    assert.match(doors.validateRoomDoor(room, [], new Set()).warning, /primary corridor network/);
});

test('door geometry reports invalid and detached door markers', () => {
    const source = fs.readFileSync(path.join(root, 'js/DoorGeometry.js'), 'utf8');
    const context = vm.createContext({ console, Math, Number, Set, Array, Object, Error });
    vm.runInContext(source + '\\n;globalThis.__DoorGeometry = DoorGeometry;', context);
    const doors = context.__DoorGeometry;
    const room = { x: 0, y: 0, w: 50, h: 50 };
    assert.match(doors.validateRoomDoor({ ...room, door: { x: 0, y: 0, w: 0, h: 4 } }, [], new Set()).error, /invalid/);
    assert.match(doors.validateRoomDoor({ ...room, door: { x: 100, y: 100, w: 4, h: 4 } }, [], new Set()).warning, /does not touch/);
});


test('corridor geometry filters invalid rectangles and merges collinear segments', () => {
    const source = fs.readFileSync(path.join(root, 'js/CorridorGeometry.js'), 'utf8');
    const context = vm.createContext({ console, Math, Number, Set, Array, Object, Error });
    vm.runInContext(source + '\\n;globalThis.__CorridorGeometry = CorridorGeometry;', context);
    const normalized = context.__CorridorGeometry.normalizeCorridors([
        { x: 0, y: 0, w: 20, h: 100 },
        { x: 0, y: 90, w: 20, h: 50 },
        { x: 20, y: 40, w: 80, h: 20 },
        { x: 5, y: 5, w: 0, h: 20 }
    ]);
    assert.equal(normalized.length, 2);
    assert.deepEqual(normalized.map(r => [r.x, r.y, r.w, r.h]), [[0, 0, 20, 140], [20, 40, 80, 20]]);
});

test('corridor geometry finds primary-network connectivity and disconnected corridors', () => {
    const source = fs.readFileSync(path.join(root, 'js/CorridorGeometry.js'), 'utf8');
    const context = vm.createContext({ console, Math, Number, Set, Array, Object, Error });
    vm.runInContext(source + '\\n;globalThis.__CorridorGeometry = CorridorGeometry;', context);
    const valid = r => r && [r.x, r.y, r.w, r.h].every(Number.isFinite) && r.w > 0 && r.h > 0;
    const corridors = [
        { x: 0, y: 0, w: 30, h: 20 },
        { x: 30, y: 5, w: 20, h: 10 },
        { x: 100, y: 100, w: 20, h: 20 },
        { x: 0, y: 0, w: 0, h: 5 }
    ];
    assert.deepEqual([...context.__CorridorGeometry.getReachableCorridorIndices(corridors, valid)], [0, 1]);
    assert.deepEqual(context.__CorridorGeometry.getDisconnectedCorridorIndices(corridors, valid), [2]);
});


test('spatial index returns unique nearby candidates and preserves exact overlap checks', () => {
    const source = fs.readFileSync(path.join(root, 'js/SpatialIndex.js'), 'utf8');
    const context = vm.createContext({ console, Math, Number, Set, Map, Array, Object });
    vm.runInContext(source + '\\n;globalThis.__SpatialIndex = SpatialIndex;', context);
    const index = context.__SpatialIndex.create(32);
    const a = { x: 0, y: 0, w: 20, h: 20 };
    const b = { x: 100, y: 100, w: 20, h: 20 };
    index.insert(a); index.insert(b);
    assert.equal(index.query({ x: 5, y: 5, w: 5, h: 5 }).length, 1);
    assert.equal(context.__SpatialIndex.rectsOverlap(a, { x: 19, y: 0, w: 10, h: 10 }, 0), true);
    assert.equal(context.__SpatialIndex.rectsOverlap(a, { x: 20, y: 0, w: 10, h: 10 }, 0), false);
});

test('room placement candidate ordering is deterministic and prefers crew quarters aft', () => {
    const source = fs.readFileSync(path.join(root, 'js/RoomPlacement.js'), 'utf8');
    const context = vm.createContext({ console, Math, Number, Map, Array, Object });
    vm.runInContext(source + '\\n;globalThis.__RoomPlacement = RoomPlacement;', context);
    const bounds = { x: 0, y: 0, w: 400, h: 400 };
    const args = { room: { key: 'crew_quarters', h: 60 }, bounds, index: 0, count: 4, revision: 1, slotStep: 99, gap: 8, isCrewQuarters: r => r.key === 'crew_quarters' };
    const first = context.__RoomPlacement.getPreferredVerticalCandidates(args);
    assert.deepEqual(first, context.__RoomPlacement.getPreferredVerticalCandidates(args));
    assert.ok(first[0] > 250, 'crew quarters should prefer the aft/bottom area');
    assert.deepEqual(context.__RoomPlacement.getPreferredSides({ preferSide: 'left' }, 0, 0), ['left', 'right']);
});


test('room placement roles identify cargo, engineering, and crew quarters', () => {
    assert.equal(RoomPlacement.getRoomRole({ key: 'cargo_hold' }), 'cargo');
    assert.equal(RoomPlacement.getRoomRole({ key: 'engineering' }), 'engineering');
    assert.equal(RoomPlacement.getRoomRole({ key: 'crew_quarters' }), 'crew');
});

test('cargo candidates favor an existing cargo cluster', () => {
    const candidates = RoomPlacement.rankCandidates({ key: 'cargo_hold', h: 40 }, [0, 100, 200, 300], {
        bounds: { y: 0, h: 400 }, placedRooms: [{ key: 'cargo_hold', y: 190, h: 40 }]
    });
    assert.equal(candidates[0], 200);
});

test('engineering candidates favor the power core vertical position', () => {
    const candidates = RoomPlacement.rankCandidates({ key: 'engineering', h: 40 }, [0, 100, 200, 300], {
        bounds: { y: 0, h: 400 }, powerCore: { key: 'power_core', y: 185, h: 40 }
    });
    assert.equal(candidates[0], 200);
});

test('crew quarters target the center and power-core clearance is enforced geometrically', () => {
    const candidates = RoomPlacement.rankCandidates({ key: 'crew_quarters', h: 40 }, [0, 100, 180, 300], {
        bounds: { y: 0, h: 400 }
    });
    assert.equal(candidates[0], 180);
    assert.equal(RoomPlacement.isWithinClearance({ x: 0, y: 0, w: 50, h: 50 }, { x: 100, y: 0, w: 50, h: 50 }, 48), false);
    assert.equal(RoomPlacement.isWithinClearance({ x: 0, y: 0, w: 50, h: 50 }, { x: 90, y: 0, w: 50, h: 50 }, 48), true);
});


test('room packing offsets selected rooms and creates connected short corridor spurs', () => {
    const rooms = [
        { key: 'science_lab', w: 40, h: 40 },
        { key: 'medical_bay', w: 40, h: 40 },
        { key: 'cargo_hold', w: 40, h: 40 }
    ];
    const corridor = { x: 140, y: 0, w: 20, h: 300 };
    const bounds = { x: 0, y: 0, w: 320, h: 300 };
    const packed = MapPacker.packRooms(rooms, corridor, bounds, 6, 2468, 0);
    assert.equal(packed.length, 3);
    assert.ok(packed.corridors.length >= 1, 'offset rooms should create connector corridors');
    for (const connector of packed.corridors) {
        assert.ok(connector.w > 0 && connector.h > 0);
        assert.ok(connector.h >= 20, 'connector must be wide enough for a room door');
    }
    const allCorridors = [corridor, ...packed.corridors];
    const reachable = DoorGeometry.getReachableCorridorIndices(allCorridors, r =>
        r && [r.x, r.y, r.w, r.h].every(Number.isFinite) && r.w > 0 && r.h > 0
    );
    for (const room of packed) {
        assert.ok([...reachable].some(index => {
            const c = allCorridors[index], d = room.door;
            return d.x < c.x + c.w && d.x + d.w > c.x &&
                d.y < c.y + c.h && d.y + d.h > c.y;
        }), room.key + ' door should connect to the corridor network');
    }
});


test('layout archetypes apply distinct functional room-zoning priorities', () => {
    const room = { key: 'crew_quarters', w: 64, h: 40 };
    const candidates = [20, 80, 160, 240, 320];
    const context = { placedRooms: [], bounds: { x: 0, y: 0, w: 400, h: 400 } };
    const rankedLinear = context.bounds
        ? RoomPlacement.rankCandidates(room, candidates, { ...context, archetype: 'linear' })
        : [];
    const rankedCross = RoomPlacement.rankCandidates(room, candidates, { ...context, archetype: 'compact' });
    const rankedNarrow = RoomPlacement.rankCandidates(room, candidates, { ...context, archetype: 'linear_narrow' });
    assert.equal(rankedLinear[0], 160);
    assert.equal(rankedCross[0], 80);
    assert.equal(rankedNarrow[0], 160);
});


test('sample-inspired archetypes rank cargo and communal spaces in distinct zones', () => {
    const bounds = { x: 0, y: 0, w: 400, h: 400 };
    const cargoRoom = { key: 'cargo_hold', w: 64, h: 40 };
    const socialRoom = { key: 'optional_mess_hall', w: 64, h: 40 };
    const cargoCandidates = [280, 300, 320];
    const linearCargo = RoomPlacement.rankCandidates(cargoRoom, cargoCandidates, { bounds, archetype: 'linear' });
    const freighterCargo = RoomPlacement.rankCandidates(cargoRoom, cargoCandidates, { bounds, archetype: 'freighter_zoning' });
    assert.equal(linearCargo[0], 300);
    assert.equal(freighterCargo[0], 320);

    const socialCandidates = [120, 140, 180, 220, 260];
    const linearSocial = RoomPlacement.rankCandidates(socialRoom, socialCandidates, { bounds, archetype: 'linear' });
    const radialSocial = RoomPlacement.rankCandidates(socialRoom, socialCandidates, { bounds, archetype: 'radial_hub' });
    assert.equal(linearSocial[0], 120);
    assert.equal(radialSocial[0], 180);
});


test('radial room ranking distributes room groups across upper and lower hub bands', () => {
    const bounds = { x: 0, y: 0, w: 400, h: 800 };
    const room = { key: 'medical_bay', h: 64 };
    const candidates = [100, 180, 260, 340, 420, 500, 580, 660];
    const upper = RoomPlacement.rankCandidates(room, candidates, { bounds, archetype: 'radial_hub', index: 0 });
    const lower = RoomPlacement.rankCandidates(room, candidates, { bounds, archetype: 'radial_hub', index: 1 });
    assert.ok(upper[0] < 300, 'first radial group should favor the upper hub band');
    assert.ok(lower[0] > 400, 'second radial group should favor the lower hub band');
});


test('radial hub validates every doorway and reports disconnected entrances', () => {
    const room = {
        key: 'radial_hub', x: 100, y: 100, w: 160, h: 160,
        doors: [
            { x: 168, y: 94, w: 24, h: 12 },
            { x: 168, y: 254, w: 24, h: 12 },
            { x: 94, y: 168, w: 12, h: 24 },
            { x: 254, y: 168, w: 12, h: 24 }
        ]
    };
    const corridors = [
        { x: 176, y: 0, w: 8, h: 100 },
        { x: 176, y: 260, w: 8, h: 100 },
        { x: 0, y: 176, w: 100, h: 8 },
        { x: 260, y: 176, w: 100, h: 8 }
    ];
    const reachable = new Set([0, 1, 2, 3]);
    const valid = DoorGeometry.validateRoomDoor(room, corridors, reachable);
    assert.deepEqual(valid.errors, []);
    assert.deepEqual(valid.warnings, []);

    const disconnected = DoorGeometry.validateRoomDoor(room, corridors.slice(0, 3), new Set([0, 1, 2]));
    assert.equal(disconnected.warnings.length, 1,
        'the starboard entrance should be reported when it has no reachable corridor');
});

test('repair normalizes all radial hub entrances after a room is moved', () => {
    const room = {
        key: 'radial_hub', x: 120, y: 120, w: 160, h: 160,
        doors: [
            { x: 188, y: 114, w: 24, h: 12, orientation: 'horizontal' },
            { x: 188, y: 274, w: 24, h: 12, orientation: 'horizontal' },
            { x: 114, y: 188, w: 12, h: 24, orientation: 'vertical' },
            { x: 274, y: 188, w: 12, h: 24, orientation: 'vertical' }
        ],
        door: null
    };
    const map = {
        frame: { x: 0, y: 0, w: 500, h: 500 },
        rooms: [room],
        corridors: [],
        gridScale: 32
    };
    MapPacker.repairLayout(map);
    assert.equal(room.doors.length, 4);
    assert.ok(Math.abs(room.doors[0].y - room.y) <= 6);
    assert.ok(Math.abs(room.doors[1].y + room.doors[1].h - (room.y + room.h)) <= 6);
    assert.ok(Math.abs(room.doors[2].x - room.x) <= 6);
    assert.ok(Math.abs(room.doors[3].x + room.doors[3].w - (room.x + room.w)) <= 6);
});

test('radial hub adds connected upper and lower cross-aisles without room overlap', () => {
    const rooms = [
        { key: 'medical_bay', w: 28, h: 28 },
        { key: 'science_lab', w: 28, h: 28 },
        { key: 'utility_room', w: 28, h: 28 },
        { key: 'cargo_hold', w: 28, h: 28 }
    ];
    const spine = { x: 190, y: 0, w: 20, h: 800 };
    const hub = { key: 'radial_hub', x: 120, y: 320, w: 160, h: 160 };
    const bounds = { x: 0, y: 0, w: 400, h: 800 };
    const packed = MapPacker.packRooms([...rooms, hub], spine, bounds, 6, 731, 0, 'radial_hub');
    const crossAisles = packed.corridors.filter(c =>
        c.w > 300 && c.h === 32 && (c.y === 256 || c.y === 512)
    );
    assert.equal(crossAisles.length, 2, 'radial network should have one upper and one lower cross-aisle');
    for (const aisle of crossAisles) {
        assert.ok(aisle.x < spine.x + spine.w && aisle.x + aisle.w > spine.x,
            'each cross-aisle must intersect the central spine');
        for (const room of packed) {
            assert.equal(MapPacker.rectsOverlap(aisle, room, 0), false,
                room.key + ' must not overlap a reserved cross-aisle');
        }
    }
});

test('radial hub packing creates varied outward branch corridors', () => {
    const rooms = [
        { key: 'medical_bay', w: 28, h: 28 },
        { key: 'science_lab', w: 28, h: 28 },
        { key: 'utility_room', w: 28, h: 28 },
        { key: 'cargo_hold', w: 28, h: 28 }
    ];
    const spine = { x: 190, y: 0, w: 20, h: 800 };
    const hub = { key: 'radial_hub', x: 120, y: 320, w: 160, h: 160 };
    const packed = MapPacker.packRooms([...rooms, hub], spine, { x: 0, y: 0, w: 400, h: 800 }, 6, 731, 0, 'radial_hub');
    assert.ok(packed.corridors.length >= 2, 'radial rooms should receive outward branch corridors');
    assert.ok(packed.corridors.every(c => c.h >= 20), 'branch corridors must support room doors');
    assert.ok(packed.corridors.some(c => c.w >= 32), 'radial branches should extend beyond the spine edge');
});


test('door validation includes a legacy singular door alongside a multi-door list', () => {
    const room = {
        x: 0, y: 0, w: 100, h: 100,
        doors: [{ x: 47, y: -6, w: 12, h: 12, orientation: 'horizontal' }],
        door: { x: 47, y: 94, w: 12, h: 12, orientation: 'horizontal' }
    };
    const allDoors = DoorGeometry.getRoomDoors(room);
    assert.equal(allDoors.length, 2);
    const corridors = [
        { x: 48, y: -20, w: 10, h: 20 },
        { x: 48, y: 100, w: 10, h: 20 }
    ];
    const result = DoorGeometry.validateRoomDoor(room, corridors, new Set([0, 1]));
    assert.deepEqual(result.errors, []);
    assert.deepEqual(result.warnings, []);
});
