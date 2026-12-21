const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ConfigValidator = require('../js/ConfigValidator.js');

const root = path.resolve(__dirname, '..');
const read = name => JSON.parse(fs.readFileSync(path.join(root, 'data', name), 'utf8'));

test('current frame, component, and layout definitions pass validation', () => {
    const errors = ConfigValidator.validate(
        read('starship_base_frames.json'),
        read('components.json'),
        read('layouts.json')
    );
    assert.deepEqual(errors, []);
});

test('invalid frame dimensions and crew ranges are rejected', () => {
    const frames = read('starship_base_frames.json');
    frames[0].size = 'Planetary';
    frames[0].minCrew = 4;
    frames[0].maxCrew = 1;
    const errors = ConfigValidator.validate(frames, read('components.json'), read('layouts.json'));
    assert.ok(errors.some(message => message.includes('unsupported or missing size')));
    assert.ok(errors.some(message => message.includes('minCrew cannot exceed maxCrew')));
});

test('invalid bay dimensions and slot costs are rejected', () => {
    const components = read('components.json');
    const first = Object.keys(components.expansion_bays)[0];
    components.expansion_bays[first].min_grid = [0, -2];
    components.expansion_bays[first].bays_required = 0;
    const errors = ConfigValidator.validate(read('starship_base_frames.json'), components, read('layouts.json'));
    assert.ok(errors.some(message => message.includes(first + ' must define a positive')));
    assert.ok(errors.some(message => message.includes(first + ' bays_required')));
});

test('missing required layouts and invalid hallway styles are rejected', () => {
    const layouts = read('layouts.json');
    delete layouts.linear_narrow;
    layouts.cross_shaped.hallway_style = 'unknown';
    const errors = ConfigValidator.validate(read('starship_base_frames.json'), read('components.json'), layouts);
    assert.ok(errors.some(message => message.includes('missing required layout "linear_narrow"')));
    assert.ok(errors.some(message => message.includes('unsupported hallway_style')));
});
