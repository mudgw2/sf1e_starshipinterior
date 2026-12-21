const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../js/LayoutStrategies.js'), 'utf8');
const context = vm.createContext({ Math });
vm.runInContext(source + '\n;globalThis.result = LayoutStrategies;', context);
const strategies = context.result;

test('layout strategies create distinct linear, freighter, and radial circulation', () => {
    const frame = { x: 100, y: 50, w: 640, h: 900 };
    const linear = strategies.getCorridors('linear', frame, 32, 160, 600);
    const freighter = strategies.getCorridors('freighter_zoning', frame, 32, 160, 600);
    const radial = strategies.getCorridors('radial_hub', frame, 32, 160, 600);
    assert.equal(linear.corridors.length, 1);
    assert.ok(freighter.main.x > linear.main.x, 'freighter spine should be offset');
    assert.equal(radial.corridors.length, 2);
    assert.ok(radial.corridors[1].w > radial.main.w * 5, 'radial hub should create a broad cross-hall');
    assert.equal(linear.main.x + linear.main.w / 2, frame.x + frame.w / 2);
});
