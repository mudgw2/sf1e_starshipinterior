const GenerationConstraints = {
    validateBaySelection: function(maxBays, entries) {
        const errors = [];
        const capacity = Number(maxBays);
        if (!Number.isInteger(capacity) || capacity < 0) {
            return { valid: false, errors: ['The selected ship frame has an invalid expansion-bay capacity.'], usedSlots: 0, remainingSlots: 0, selectedKeys: [] };
        }

        let usedSlots = 0;
        const selectedKeys = [];
        (Array.isArray(entries) ? entries : []).forEach(entry => {
            const key = String(entry && entry.key || 'unknown');
            const quantity = Number(entry && entry.quantity);
            const cost = Number(entry && entry.cost);
            if (!Number.isInteger(quantity) || quantity < 0 || quantity > 99) {
                errors.push(key + ': quantity must be a whole number from 0 to 99.');
                return;
            }
            if (!Number.isInteger(cost) || cost < 1 || cost > 999) {
                errors.push(key + ': slot cost must be a whole number from 1 to 999.');
                return;
            }
            usedSlots += quantity * cost;
            for (let i = 0; i < quantity; i++) selectedKeys.push(key);
        });

        if (usedSlots > capacity) {
            errors.push('Expansion bay capacity exceeded: ' + usedSlots + ' of ' + capacity +
                ' slots selected (' + (usedSlots - capacity) + ' over capacity). Reduce the selected quantities.');
        }

        return {
            valid: errors.length === 0,
            errors,
            usedSlots,
            remainingSlots: Math.max(0, capacity - usedSlots),
            selectedKeys: errors.length ? [] : selectedKeys
        };
    },
    validateBayGeometry: function(frameConfig, entries, archetype, definitions) {
        const errors = [];
        const frameWidth = Number(frameConfig && frameConfig.grid_width);
        const frameLength = Number(frameConfig && frameConfig.grid_length);
        if (!Number.isFinite(frameWidth) || !Number.isFinite(frameLength) || frameWidth < 1 || frameLength < 1) {
            return { valid: false, errors: ['The selected ship frame has invalid grid dimensions.'] };
        }

        const corridorWidth = archetype === 'linear_narrow' ? 1 : 2;
        const sideWidth = Math.floor(((frameWidth - corridorWidth) / 2) - (4 / 32));
        const usableLength = frameLength - 2;
        (Array.isArray(entries) ? entries : []).forEach(entry => {
            const key = String(entry && entry.key || 'unknown');
            const quantity = Number(entry && entry.quantity);
            if (!Number.isInteger(quantity) || quantity <= 0) return;
            const definition = definitions && definitions[key];
            const dimensions = definition && definition.min_grid;
            if (!Array.isArray(dimensions) || dimensions.length < 2) {
                errors.push(key + ': room dimensions are missing or invalid.');
                return;
            }
            const width = Number(dimensions[0]);
            const height = Number(dimensions[1]);
            if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
                errors.push(key + ': room dimensions must be positive grid values.');
                return;
            }
            if (width > sideWidth) {
                errors.push((definition.name || key) + ' is ' + width + ' grids wide, but this frame provides only ' + sideWidth + ' grids beside the corridor.');
            }
            if (height > usableLength) {
                errors.push((definition.name || key) + ' is ' + height + ' grids long, but this frame provides only ' + usableLength + ' usable grids along its length.');
            }
        });
        return { valid: errors.length === 0, errors, sideWidth, usableLength };
    }
};

if (typeof module !== 'undefined' && module.exports) module.exports = GenerationConstraints;
