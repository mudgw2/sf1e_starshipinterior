const ConfigDataLoader = {
    load: async function(options = {}) {
        const scriptPattern = options.scriptPattern || /(?:^|\\/)MapController\\.js(?:\\?|$)/i;
        const scripts = options.scripts || (typeof document !== 'undefined' ? Array.from(document.scripts) : []);
        const controllerScript = scripts.find(script => scriptPattern.test(script.src || ''));
        if (!controllerScript) {
            throw new Error('MapController.js could not determine the application data directory.');
        }

        const fetchJSON = options.fetchJSON || (typeof fetch === 'function' ? fetch : null);
        if (!fetchJSON) throw new Error('Fetch is not available to load application configuration.');

        const dataRoot = new URL('../data/', controllerScript.src);
        const loadJSON = async filename => {
            const url = new URL(filename, dataRoot);
            const response = await fetchJSON(url.href, {
                cache: 'no-store',
                credentials: 'same-origin'
            });
            if (!response || !response.ok) {
                const status = response && Number.isFinite(response.status) ? response.status : 'unknown';
                throw new Error(`Could not load ${filename} (HTTP ${status}). Check the data directory and web-server permissions.`);
            }
            try {
                return await response.json();
            } catch (error) {
                throw new Error(`${filename} is not valid JSON: ${error.message}`);
            }
        };

        const components = await loadJSON('components.json');
        const layouts = await loadJSON('layouts.json');
        const validator = options.validator || (typeof ConfigValidator !== 'undefined' ? ConfigValidator : null);
        if (!validator || typeof validator.validate !== 'function') {
            throw new Error('Configuration validator is not available.');
        }

        const errors = validator.validate(options.baseFrames || [], components, layouts);
        if (errors.length) {
            throw new Error('Configuration validation failed:\\n' + errors.map(message => '• ' + message).join('\\n'));
        }
        if (!components || !components.mandatory_rooms || !components.expansion_bays ||
            !Object.keys(components.expansion_bays).length) {
            throw new Error('components.json has no expansion_bays component definitions.');
        }
        if (!layouts || !Object.keys(layouts).length) {
            throw new Error('layouts.json did not load or contains no layout definitions.');
        }
        return { components, layouts };
    }
};

if (typeof module !== 'undefined' && module.exports) module.exports = ConfigDataLoader;
