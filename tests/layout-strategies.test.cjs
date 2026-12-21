const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../js/LayoutStrategies.js'), 'utf8');
const context = vm.createContext({ Math });
vm.runInContext(source + '\n;globalThis.result = LayoutStrategies;', context);
const strategies = context.result;

test('linear and freighter retain their own circulation patterns', () => {
    const frame = { x: 100, y: 50, w: 640, h: 900 };
    const linear = strategies.getCorridors('linear', frame, 32, 160, 600);
    const freighter = strategies.getCorridors('freighter_zoning', frame, 32, 160, 600);
    assert.equal(linear.corridors.length, 1);
    assert.ok(freighter.main.x > linear.main.x, 'freighter spine should be offset');
    assert.equal(linear.main.x + linear.main.w / 2, frame.x + frame.w / 2);
});

test('radial hub creates a central communal room and four-way circulation', () => {
    const frame = { x: 100, y: 50, w: 640, h: 900 };
    const radial = strategies.getCorridors('radial_hub', frame, 32, 160, 600);
    assert.ok(radial.hub, 'radial layout must include a real hub room');
    assert.ok(radial.hub.w >= 4 * 32 && radial.hub.h >= 3 * 32);
    assert.equal(radial.corridors.length, 3, 'one continuous spine plus two lateral approaches');
    const centerX = radial.hub.x + radial.hub.w / 2;
    const centerY = radial.hub.y + radial.hub.h / 2;
    assert.ok(radial.corridors.some(c => c.x <= centerX && c.x + c.w >= centerX), 'north/south spine crosses hub center');
    assert.ok(radial.corridors.some(c => c.y <= centerY && c.y + c.h >= centerY && c.x < radial.hub.x), 'port approach reaches hub');
    assert.ok(radial.corridors.some(c => c.y <= centerY && c.y + c.h >= centerY && c.x >= radial.hub.x + radial.hub.w), 'starboard approach reaches hub');
});


test('radial hub Power Core entrance aligns with the north-south spine, not a lateral spoke', () => {
    const frame = { x: 100, y: 50, w: 640, h: 900 };
    const radial = strategies.getCorridors('radial_hub', frame, 32, 160, 600);
    const doorX = strategies.getCoreDoorX(radial);
    const spineCenter = radial.corridors[0].x + radial.corridors[0].w / 2;
    const lateralCenter = radial.corridors[1].x + radial.corridors[1].w / 2;
    assert.equal(doorX + 12, spineCenter);
    assert.notEqual(doorX + 12, lateralCenter);
});
