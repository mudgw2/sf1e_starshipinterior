const ConfigValidator = {
    validate: function(frames, components, layouts) {
        const errors = [];
        const sizes = new Set(['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan', 'Colossal', 'Supercolossal']);
        const mountTypes = ['forward', 'port', 'starboard', 'aft', 'turret'];
        const gridValid = value => Array.isArray(value) && value.length === 2 &&
            value.every(n => Number.isInteger(n) && n > 0 && n <= 100);

        if (!Array.isArray(frames) || frames.length === 0) {
            errors.push('starship_base_frames.json must contain at least one frame.');
        } else {
            const names = new Set();
            frames.forEach((frame, index) => {
                const label = frame && frame.name ? String(frame.name) : 'Frame #' + (index + 1);
                if (!frame || typeof frame !== 'object' || typeof frame.name !== 'string' || !frame.name.trim()) {
                    errors.push(label + ': missing frame name.');
                    return;
                }
                if (names.has(frame.name.toLowerCase())) errors.push(label + ': duplicate frame name.');
                names.add(frame.name.toLowerCase());
                if (!sizes.has(frame.size)) errors.push(label + ': unsupported or missing size "' + frame.size + '".');
                ['hp', 'hpIncrement', 'ct', 'expansionBays', 'minCrew', 'maxCrew', 'costBP'].forEach(field => {
                    if (!Number.isFinite(frame[field]) || frame[field] < 0) {
                        errors.push(label + ': ' + field + ' must be a non-negative number.');
                    }
                });
                if (Number.isFinite(frame.minCrew) && Number.isFinite(frame.maxCrew) && frame.minCrew > frame.maxCrew) {
                    errors.push(label + ': minCrew cannot exceed maxCrew.');
                }
                if (!frame.mounts || mountTypes.some(type => !Array.isArray(frame.mounts[type]))) {
                    errors.push(label + ': mounts must define forward, port, starboard, aft, and turret arrays.');
                }
            });
        }

        if (!components || typeof components !== 'object') {
            errors.push('components.json must contain an object.');
        } else {
            if (!components.mandatory_rooms || typeof components.mandatory_rooms !== 'object') {
                errors.push('components.json is missing mandatory_rooms.');
            } else {
                ['bridge', 'power_core', 'crew_quarters', 'engineering'].forEach(key => {
                    const room = components.mandatory_rooms[key];
                    if (!room || !gridValid(room.min_grid)) {
                        errors.push('mandatory_rooms.' + key + ' must define a positive two-dimensional min_grid.');
                    }
                });
            }
            if (!components.expansion_bays || typeof components.expansion_bays !== 'object' ||
                Object.keys(components.expansion_bays).length === 0) {
                errors.push('components.json must define at least one expansion bay.');
            } else {
                Object.entries(components.expansion_bays).forEach(([key, bay]) => {
                    if (!bay || typeof bay.name !== 'string' || !bay.name.trim()) {
                        errors.push('expansion_bays.' + key + ' is missing its display name.');
                    }
                    if (!gridValid(bay && bay.min_grid)) {
                        errors.push('expansion_bays.' + key + ' must define a positive two-dimensional min_grid.');
                    }
                    if (!Number.isInteger(bay && bay.bays_required) || bay.bays_required < 1 || bay.bays_required > 999) {
                        errors.push('expansion_bays.' + key + ' bays_required must be an integer from 1 to 999.');
                    }
                });
            }
            if (components.frames !== undefined) {
                if (!components.frames || typeof components.frames !== 'object' || Array.isArray(components.frames)) {
                    errors.push('components.frames must be an object keyed by normalized frame name.');
                } else {
                    Object.entries(components.frames).forEach(([key, frame]) => {
                        if (!frame || !gridValid([frame.grid_width, frame.grid_length])) {
                            errors.push('components.frames.' + key + ' must define positive grid_width and grid_length values.');
                        }
                    });
                }
            }
        }

        const validHallways = new Set(['spine', 'cross', 'spine_narrow', 'hub']);
        const expectedLayouts = ['linear_symmetrical', 'cross_shaped', 'linear_narrow'];
        if (!layouts || typeof layouts !== 'object' || Array.isArray(layouts)) {
            errors.push('layouts.json must contain a layout object.');
        } else {
            expectedLayouts.forEach(key => {
                if (!layouts[key]) errors.push('layouts.json is missing required layout "' + key + '".');
            });
            Object.entries(layouts).forEach(([key, layout]) => {
                if (!layout || typeof layout.name !== 'string' || !layout.name.trim()) {
                    errors.push('layouts.' + key + ' is missing its display name.');
                }
                if (!layout || typeof layout.description !== 'string' || !layout.description.trim()) {
                    errors.push('layouts.' + key + ' is missing its description.');
                }
                if (!layout || !validHallways.has(layout.hallway_style)) {
                    errors.push('layouts.' + key + ' has an unsupported hallway_style.');
                }
            });
        }
        return errors;
    }
};

if (typeof module !== 'undefined' && module.exports) module.exports = ConfigValidator;
