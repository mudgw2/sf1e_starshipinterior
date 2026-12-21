const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.resolve(__dirname, '../js/MapRenderer.js'), 'utf8');
const context = vm.createContext({
    MapGeometry: { normalizeKey: value => String(value || '').toLowerCase() },
    Math
});
vm.runInContext(source + '\n;globalThis.__MapRenderer = MapRenderer;', context);
const renderer = context.__MapRenderer;

function draw(key) {
    const calls = [];
    const ctx = new Proxy({}, {
        get(target, name) {
            if (name in target) return target[name];
            if (name === 'setLineDash') return (...args) => calls.push([name, ...args]);
            return (...args) => calls.push([name, ...args]);
        },
        set(target, name, value) {
            target[name] = value;
            return true;
        }
    });
    renderer.drawFurniture(ctx, { key, x: 0, y: 0, w: 64, h: key.includes('quarters') ? 128 : 64 });
    return calls;
}

test('private quarters render bed and wardrobe furniture', () => {
    const calls = draw('optional_captains_quarters');
    const rectangles = calls.filter(call => call[0] === 'strokeRect');
    assert.ok(rectangles.length >= 3);
    assert.ok(!rectangles.some(call => call[3] === 20 && call[4] > 20), 'should not use generic bunk rows');
});

test('washrooms render fixture details', () => {
    const calls = draw('optional_washroom');
    assert.ok(calls.some(call => call[0] === 'arc'));
    assert.ok(calls.filter(call => call[0] === 'strokeRect').length >= 2);
});

test('utility and storage rooms render shelving', () => {
    for (const key of ['optional_utility_room', 'optional_storage_room']) {
        const calls = draw(key);
        assert.ok(calls.filter(call => call[0] === 'strokeRect').length >= 2, key);
    }
});

test('observation lounges render window and seating', () => {
    const calls = draw('optional_observation_lounge');
    assert.ok(calls.filter(call => call[0] === 'strokeRect').length >= 3);
});
