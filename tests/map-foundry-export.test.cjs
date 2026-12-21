const test = require('node:test');
const assert = require('node:assert/strict');
const MapFoundryExport = require('../js/MapFoundryExport.js');

const image = 'data:image/png;base64,AA==';
const map = overrides => ({
    shipName: 'Test Ship',
    gridScale: 32,
    canvasDimensions: { width: 640, height: 960 },
    walls: [],
    ...overrides
});

test('builds Foundry grid dimensions from canvas dimensions and grid scale', () => {
    const payload = MapFoundryExport.buildPayload(map(), image);
    assert.equal(payload.grid_width, 20);
    assert.equal(payload.grid_height, 30);
    assert.equal(payload.ship_name, 'Test Ship');
});

test('converts wall coordinates to Foundry grid pixels and preserves door markers', () => {
    const payload = MapFoundryExport.buildPayload(map({
        gridScale: 16,
        canvasDimensions: { width: 320, height: 480 },
        walls: [{ x1: 8, y1: 16, x2: 24, y2: 32, isDoor: true }]
    }), image);
    assert.deepEqual(JSON.parse(payload.walls_data), [
        { x1: 16, y1: 32, x2: 48, y2: 64, isDoor: true }
    ]);
    assert.equal(payload.validation_report.door_count, 1);
});

test('rejects missing or invalid map geometry', () => {
    assert.throws(() => MapFoundryExport.buildPayload({}, image), /valid map/);
    assert.throws(() => MapFoundryExport.buildPayload(map({
        canvasDimensions: { width: 0, height: 100 }
    }), image), /positive canvas dimensions/);
});

test('rejects grid dimensions outside Foundry export limits', () => {
    assert.throws(() => MapFoundryExport.buildPayload(map({
        canvasDimensions: { width: 16032, height: 100 }
    }), image), /between 1 and 500/);
});

test('rejects malformed image data before sending an export request', () => {
    assert.throws(() => MapFoundryExport.buildPayload(map(), 'not-an-image'), /valid PNG/);
});

test('rejects non-finite wall coordinates instead of serializing NaN', () => {
    assert.throws(() => MapFoundryExport.buildPayload(map({
        walls: [{ x1: 0, y1: 0, x2: 'bad', y2: 10 }]
    }), image), /Wall segment 1 has invalid coordinates/);
});

test('drops zero-length wall segments from the export payload', () => {
    const payload = MapFoundryExport.buildPayload(map({
        walls: [
            { x1: 8, y1: 8, x2: 8, y2: 8 },
            { x1: 0, y1: 0, x2: 32, y2: 0 }
        ]
    }), image);
    assert.equal(JSON.parse(payload.walls_data).length, 1);
});

test('rejects excessive wall counts', () => {
    assert.throws(() => MapFoundryExport.buildPayload(map({
        walls: Array.from({ length: 20001 }, () => ({ x1: 0, y1: 0, x2: 1, y2: 1 }))
    }), image), /20,000 wall segments/);
});

test('reports clean geometry and wall and door totals', () => {
    const report = MapFoundryExport.buildPayload(map({
        walls: [{ x1: 0, y1: 0, x2: 32, y2: 0, isDoor: true }]
    }), image).validation_report;
    assert.equal(report.status, 'pass');
    assert.equal(report.wall_count, 1);
    assert.equal(report.door_count, 1);
    assert.equal(report.warnings.length, 0);
});

test('warns when there are no wall segments or door markers', () => {
    const report = MapFoundryExport.buildPayload(map(), image).validation_report;
    assert.equal(report.status, 'warning');
    assert.equal(report.warnings.length, 2);
});

test('detects duplicate and out-of-bounds wall segments', () => {
    const report = MapFoundryExport.buildPayload(map({
        walls: [
            { x1: 0, y1: 0, x2: 32, y2: 0 },
            { x1: 32, y1: 0, x2: 0, y2: 0 },
            { x1: 0, y1: 10, x2: 700, y2: 10 }
        ]
    }), image).validation_report;
    assert.equal(report.status, 'warning');
    assert.equal(report.warnings.some(item => item.key === 'duplicates'), true);
    assert.equal(report.warnings.some(item => item.key === 'bounds'), true);
});
