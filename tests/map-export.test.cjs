const test = require('node:test');
const assert = require('node:assert/strict');
const MapExport = require('../js/MapExport.js');

test('creates safe PNG filenames from ship names', () => {
    assert.equal(MapExport.createPngFilename('The Long Voyage'), 'The_Long_Voyage_interior.png');
    assert.equal(MapExport.createPngFilename('  A/B: C!  '), 'AB_C_interior.png');
});

test('uses a safe fallback for empty or fully filtered ship names', () => {
    assert.equal(MapExport.createPngFilename(''), 'starship_interior.png');
    assert.equal(MapExport.createPngFilename('🔥'), 'starship_interior.png');
});
