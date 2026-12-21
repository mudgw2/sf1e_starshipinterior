const test = require('node:test');
const assert = require('node:assert/strict');
const GenerationConstraints = require('../js/GenerationConstraints.js');

test('accepts selections within a frame capacity', () => {
    const result = GenerationConstraints.validateBaySelection(6, [
        { key: 'armory', quantity: 2, cost: 1 },
        { key: 'hangar_bay', quantity: 1, cost: 3 }
    ]);
    assert.equal(result.valid, true);
    assert.equal(result.usedSlots, 5);
    assert.equal(result.remainingSlots, 1);
    assert.deepEqual(result.selectedKeys, ['armory', 'armory', 'hangar_bay']);
});

test('rejects selections that exceed capacity without silently truncating them', () => {
    const result = GenerationConstraints.validateBaySelection(4, [
        { key: 'hangar_bay', quantity: 2, cost: 3 }
    ]);
    assert.equal(result.valid, false);
    assert.equal(result.usedSlots, 6);
    assert.deepEqual(result.selectedKeys, []);
    assert.match(result.errors.join(' '), /2 over capacity/);
});

test('rejects fractional, negative, and excessive quantities', () => {
    for (const quantity of [-1, 1.5, 100]) {
        const result = GenerationConstraints.validateBaySelection(10, [
            { key: 'invalid_bay', quantity, cost: 1 }
        ]);
        assert.equal(result.valid, false);
        assert.deepEqual(result.selectedKeys, []);
    }
});

test('rejects invalid capacity and slot costs', () => {
    assert.equal(GenerationConstraints.validateBaySelection(-1, []).valid, false);
    assert.equal(GenerationConstraints.validateBaySelection(5, [
        { key: 'bad_cost', quantity: 1, cost: 0 }
    ]).valid, false);
});

test('supports frames with no bays and unlimited-bay frames', () => {
    assert.equal(GenerationConstraints.validateBaySelection(0, []).valid, true);
    const unlimited = GenerationConstraints.validateBaySelection(999, [
        { key: 'cargo_hold', quantity: 99, cost: 2 }
    ]);
    assert.equal(unlimited.valid, true);
    assert.equal(unlimited.remainingSlots, 801);
});
