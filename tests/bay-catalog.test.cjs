const test = require('node:test');
const assert = require('node:assert/strict');
const BayCatalog = require('../js/BayCatalog.js');

test('assigns expansion bays to stable categories', () => {
    assert.equal(BayCatalog.categoryFor('medical_bay'), 'medical');
    assert.equal(BayCatalog.categoryFor('cargo_hold'), 'cargo');
    assert.equal(BayCatalog.categoryFor('recreation_suite_gym'), 'recreation');
});

test('filters by category and case-insensitive name or key', () => {
    assert.equal(BayCatalog.matches('medical_bay', { name: 'Medical Bay' }, 'MEDICAL', 'medical'), true);
    assert.equal(BayCatalog.matches('medical_bay', { name: 'Medical Bay' }, 'cargo', 'medical'), false);
    assert.equal(BayCatalog.matches('cargo_hold', { name: 'Cargo Hold' }, '', 'cargo'), true);
    assert.equal(BayCatalog.matches('cargo_hold', { name: 'Cargo Hold' }, 'medical', 'all'), false);
});

test('empty query matches all bays in the selected category', () => {
    assert.equal(BayCatalog.matches('armory', { name: 'Armory' }, '', 'defense'), true);
    assert.equal(BayCatalog.matches('armory', { name: 'Armory' }, '', 'science'), false);
});
