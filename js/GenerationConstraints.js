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
    }
};

if (typeof module !== 'undefined' && module.exports) module.exports = GenerationConstraints;
