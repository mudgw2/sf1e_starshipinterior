const BayCatalog = {
    categories: {
        crew: ['guest_quarters', 'passenger_seating'],
        medical: ['medical_bay', 'cloning_pod', 'arcane_mortuary'],
        science: ['science_lab', 'arcane_laboratory', 'drift_laboratory', 'dimensional_analyzer', 'splicing_lab', 'synthesis_bay', 'hydroponic_garden'],
        engineering: ['power_core_housing', 'thrusters_primer', 'recycling_system', 'magic_workshop', 'tech_workshop'],
        cargo: ['cargo_hold', 'smuggling_compartment', 'vault'],
        defense: ['armory', 'brig', 'sealed_environment'],
        transport: ['hangar_bay', 'shuttle_bay', 'vehicle_bay', 'launch_tube', 'escape_pods', 'life_boats', 'line_thrower', 'teleporter_pad'],
        recreation: ['recreation_suite_gym', 'recreation_suite_lounge', 'recreation_suite_trivid', 'conference_rooms'],
        special: ['mining_equipment']
    },
    categoryFor: function(key) {
        for (const [category, keys] of Object.entries(this.categories)) {
            if (keys.includes(key)) return category;
        }
        return 'special';
    },
    matches: function(key, definition, query, category) {
        const normalizedQuery = String(query || '').trim().toLowerCase();
        if (category && category !== 'all' && this.categoryFor(key) !== category) return false;
        if (!normalizedQuery) return true;
        return [key, definition?.name, definition?.description]
            .some(value => String(value || '').toLowerCase().includes(normalizedQuery));
    }
};
if (typeof module !== 'undefined' && module.exports) module.exports = BayCatalog;
