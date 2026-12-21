const test = require('node:test');
const assert = require('node:assert/strict');
const StatBlockParser = require('../js/StatBlockParser.js');

const bays = {
    medical_bay: { name: 'Medical Bay' },
    cargo_hold: { name: 'Cargo Hold' },
    guest_quarters: { name: 'Guest Quarters' }
};

test('parses labeled ship name, base frame, and crew quarters tier', () => {
    const result = StatBlockParser.parse(
        'STARSHIP\nName: Wayfarer [Tier 4]\nBase Frame: Explorer\nGood Crew Quarters\nComplement: 12',
        bays
    );
    assert.equal(result.name, 'Wayfarer');
    assert.equal(result.frameName, 'Explorer');
    assert.equal(result.crewQuartersTier, 'good');
    assert.equal(result.complement, 12);
});

test('parses expansion bay quantities across comma and newline separated entries', () => {
    const result = StatBlockParser.parse(
        'Name: Test Vessel\nExpansion Bays: Medical Bay (2), Cargo Hold x3\nGuest Quarters\nCrew: 12',
        bays
    );
    assert.equal(result.bayQuantities.medical_bay, 2);
    assert.equal(result.bayQuantities.cargo_hold, 3);
    assert.equal(result.bayQuantities.guest_quarters, 1);
});

test('supports unlabeled ship names and known frame names', () => {
    const result = StatBlockParser.parse(
        'The Long Voyage\nTier 5\nInterceptor Drone\nExpansion Bay: Cargo Hold',
        bays
    );
    assert.equal(result.name, 'The Long Voyage');
    assert.equal(result.frameName, 'Interceptor Drone');
    assert.equal(result.bayQuantities.cargo_hold, 1);
});

test('returns safe empty results for blank or unrecognized input', () => {
    const blank = StatBlockParser.parse('   ', bays);
    assert.equal(blank.name, '');
    assert.equal(blank.frameName, '');
    assert.deepEqual(blank.bayQuantities, {});
    assert.equal(blank.complement, null);

    const unknown = StatBlockParser.parse('Tier 2\nHP 30', bays);
    assert.equal(unknown.name, '');
    assert.deepEqual(unknown.bayQuantities, {});
});
