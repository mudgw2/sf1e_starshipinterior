const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'js/ConfigDataLoader.js'), 'utf8');
const context = vm.createContext({ URL, Array, Object, Number, Error, Map });
vm.runInContext(source + '\\n;globalThis.__loader = ConfigDataLoader;', context);
const loader = context.__loader;

const validComponents = { mandatory_rooms: { bridge: {} }, expansion_bays: { medical: {} } };
const validLayouts = { linear_symmetrical: { name: 'Linear' } };
const validator = { validate: () => [] };
const scripts = [{ src: 'https://example.test/app/js/MapController.js?v=1' }];

test('configuration loader resolves data paths relative to controller script', async () => {
    const requests = [];
    const result = await loader.load({
        scripts, validator, baseFrames: [],
        fetchJSON: async url => {
            requests.push(url);
            return { ok: true, json: async () => url.endsWith('components.json') ? validComponents : validLayouts };
        }
    });
    assert.deepEqual(requests, [
        'https://example.test/app/data/components.json',
        'https://example.test/app/data/layouts.json'
    ]);
    assert.equal(result.components, validComponents);
    assert.equal(result.layouts, validLayouts);
});

test('configuration loader reports HTTP failures with filename and status', async () => {
    await assert.rejects(
        loader.load({ scripts, validator, fetchJSON: async () => ({ ok: false, status: 403 }) }),
        /components.json \\(HTTP 403\\)/
    );
});

test('configuration loader reports malformed JSON', async () => {
    await assert.rejects(
        loader.load({
            scripts, validator,
            fetchJSON: async () => ({ ok: true, json: async () => { throw new Error('Unexpected token'); } })
        }),
        /components.json is not valid JSON: Unexpected token/
    );
});

test('configuration loader rejects invalid definitions and missing script URL', async () => {
    await assert.rejects(
        loader.load({
            scripts, validator: { validate: () => ['bad frame'] },
            fetchJSON: async url => ({ ok: true, json: async () => url.endsWith('components.json') ? validComponents : validLayouts })
        }),
        /Configuration validation failed:[\\s\\S]*bad frame/
    );
    await assert.rejects(loader.load({ scripts: [], validator }), /could not determine the application data directory/);
});
