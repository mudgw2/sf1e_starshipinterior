const StatBlockParser = {
    parse: function(input, bayDefinitions = {}) {
        const text = String(input || '').trim();
        if (!text) {
            return { name: '', frameName: '', crewQuartersTier: '', bayText: '', bayQuantities: {}, complement: null };
        }

        let name = '';
        const nameLabeled = text.match(/(?:^|\\n)\\s*(?:STARSHIP\\s+)?Name[:\\s]+([^\\n]+)/i);
        if (nameLabeled) {
            name = nameLabeled[1].replace(/[(\\[].*$/, '').trim();
        } else {
            const firstLine = text.split(/\\n/).map(line => line.trim())
                .find(line => line && !/^(TIER|SIZE|SPEED|HP|FRAME)/i.test(line));
            if (firstLine) name = firstLine.replace(/[(\\[].*$/, '').replace(/^#+\\s*/, '').trim();
        }
        if (!(name.length > 2 && name.length < 60)) name = '';

        const frameMatch = text.match(/(?:Base\\s+)?Frame[:\\s]+([A-Za-z][A-Za-z0-9 \\-']+)/i)
            || text.match(/\\b(Interceptor(?:\\s+Drone)?|Pioneer|Probe|Racer|Fighter|Heavy Interceptor|Skiff|Shuttle|Courier|Light Freighter|Light Hauler|Science Vessel|Explorer|Medical Ship|Transport|Oma|Destroyer|Mining Ship|Heavy Freighter|Heavy Hauler|Bulk Freighter|Cruiser|Colony Ship|Carrier|Battleship|Supertanker|Dreadnought|Supercarrier|Base Ship|Ultranought)\\b/i);
        const frameName = frameMatch ? (frameMatch[1] || frameMatch[0]).trim() : '';

        let crewQuartersTier = '';
        if (/luxurious\\s+crew\\s+quarters/i.test(text)) crewQuartersTier = 'luxurious';
        else if (/good\\s+crew\\s+quarters/i.test(text)) crewQuartersTier = 'good';
        else if (/common\\s+crew\\s+quarters/i.test(text)) crewQuartersTier = 'common';

        let bayText = '';
        const baySection = text.match(/Expansion\\s+Bays?[:\\s]*([\\s\\S]*?)(?=\\n\\s*(?:Crew|Computer|Defenses|Systems|Weapons|Modifiers|Critical|HP\\b|Shields|Speed|Piloting|Tier)\\b|$)/i);
        if (baySection) bayText = baySection[1];
        else {
            const single = text.match(/Expansion\\s+Bays?[:\\s]+([^\\n]+)/i);
            if (single) bayText = single[1];
        }

        const bayQuantities = {};
        if (bayText) {
            const tokens = bayText.split(/[ ,\\n]/).map(token => token.trim()).filter(Boolean);
            Object.keys(bayDefinitions || {}).forEach(key => {
                const definition = bayDefinitions[key];
                const bayName = String(definition.name || key).toLowerCase();
                let total = 0;
                tokens.forEach(token => {
                    const lower = token.toLowerCase();
                    if (lower.includes(bayName) || bayName.includes(lower.replace(/\\s*[\\(×x].*$/, '').trim())) {
                        const quantityMatch = token.match(/(?:[\\(×x]\\s*)(\\d+)(?:\\s*\\))?/) || token.match(/^(\\d+)\\s+/);
                        total += quantityMatch ? parseInt(quantityMatch[1], 10) : 1;
                    }
                });
                if (total === 0) {
                    const escapedName = bayName.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&');
                    const expression = new RegExp(escapedName + '(?:\\\\s*[\\\\(×x]?\\\\s*(\\\\d+))?', 'gi');
                    let match;
                    while ((match = expression.exec(bayText)) !== null) total += match[1] ? parseInt(match[1], 10) : 1;
                }
                if (total > 0) bayQuantities[key] = total;
            });
        }

        const complementMatch = text.match(/Complement[:\\s]+(\\d+)/i);
        return {
            name,
            frameName,
            crewQuartersTier,
            bayText,
            bayQuantities,
            complement: complementMatch ? parseInt(complementMatch[1], 10) : null
        };
    }
};

if (typeof module !== 'undefined' && module.exports) module.exports = StatBlockParser;
