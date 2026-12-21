const test = require('node:test');
const assert = require('node:assert/strict');
const MapFoundryExport = require('../js/MapFoundryExport.js');

test('builds Foundry grid dimensions from canvas dimensions and grid scale', () => {
    const payload = MapFoundryExport.buildPayload({
        shipName: 'Test Ship',
        gridScale: 32,
        canvasDimensions: { width: 640, height: 960 },
        walls: []
    }, 'data:image/png;base64,AA==');
    assert.equal(payload.grid_width, 20);
    assert.equal(payload.grid_height, 30);
    assert.equal(payload.ship_name, 'Test Ship');
});

test('converts wall coordinates to Foundry grid pixels and preserves door markers', () => {
    const payload = MapFoundryExport.buildPayload({
        gridScale: 16,
        canvasDimensions: { width: 320, height: 480 },
        walls: [{ x1: 8, y1: 16, x2: 24, y2: 32, isDoor: true }]
    }, 'data:image/png;base64,AA==');
    assert.deepEqual(JSON.parse(payload.walls_data), [
        { x1: 16, y1: 32, x2: 48, y2: 64, isDoor: true }
    ]);
});

test('rejects missing or invalid map geometry', () => {
    assert.throws(() => MapFoundryExport.buildPayload({}, 'image'), /Generate a valid map/);
});
