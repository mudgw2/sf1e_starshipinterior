const test = require('node:test');
const assert = require('node:assert/strict');
const MapNavigation = require('../js/MapNavigation.js');

test('clamps map zoom to controller limits and rounds to hundredths', () => {
    const controller = { minMapZoom: 0.25, maxMapZoom: 2.5 };
    assert.equal(MapNavigation.clampMapZoom(controller, 1.236), 1.24);
    assert.equal(MapNavigation.clampMapZoom(controller, 0.01), 0.25);
    assert.equal(MapNavigation.clampMapZoom(controller, 9), 2.5);
});

test('navigation zoom delegates preserve controller zoom state', () => {
    const controller = { minMapZoom: 0.2, maxMapZoom: 3, mapZoom: 1 };
    const result = MapNavigation.clampMapZoom(controller, controller.mapZoom + 0.15);
    assert.equal(result, 1.15);
    assert.equal(controller.mapZoom, 1);
});
