const StatBlockParser = {
    parse: function(input, bayDefinitions = {}) {
        const text = String(input || '').trim();
        if (!text) return { name: '', frameName: '', crewQuartersTier: '', bayText: '', bayQuantities: {}, complement: null };
        let name = '';
        const labeledName = text.match(/(?:^|\n)\s*(?:STARSHIP\s+)?Name[:\s]+([^\n]+)/i);
        if (labeledName) name = labeledName[1].replace(/[(\[].*$/, '').trim();
        else {
            const firstLine = text.split(/\n/).map(line => line.trim()).find(line => line && !/^(TIER|SIZE|SPEED|HP|FRAME)/i.test(line));
            if (firstLine) name = firstLine.replace(/[(\[].*$/, '').replace(/^#+\s*/, '').trim();
        }
        if (name.length <= 2 || name.length >= 60) name = '';
        const frameMatch = text.match(/(?:Base\s+)?Frame[:\s]+([A-Za-z][A-Za-z0-9 \-']+)/i)
            || text.match(/\b(Interceptor(?:\s+Drone)?|Pioneer|Probe|Racer|Fighter|Heavy Interceptor|Skiff|Shuttle|Courier|Light Freighter|Light Hauler|Science Vessel|Explorer|Medical Ship|Transport|Oma|Destroyer|Mining Ship|Heavy Freighter|Heavy Hauler|Bulk Freighter|Cruiser|Colony Ship|Carrier|Battleship|Supertanker|Dreadnought|Supercarrier|Base Ship|Ultranought)\b/i);
        const frameName = frameMatch ? (frameMatch[1] || frameMatch[0]).trim() : '';
        let crewQuartersTier = '';
        if (/luxurious\s+crew\s+quarters/i.test(text)) crewQuartersTier = 'luxurious';
        else if (/good\s+crew\s+quarters/i.test(text)) crewQuartersTier = 'good';
        else if (/common\s+crew\s+quarters/i.test(text)) crewQuartersTier = 'common';
        let bayText = '';
        const section = text.match(/Expansion\s+Bays?[:\s]*([\s\S]*?)(?=\n\s*(?:Crew|Computer|Defenses|Systems|Weapons|Modifiers|Critical|HP\b|Shields|Speed|Piloting|Tier)\b|$)/i);
        if (section) bayText = section[1];
        else {
            const singleLine = text.match(/Expansion\s+Bays?[:\s]+([^\n]+)/i);
            if (singleLine) bayText = singleLine[1];
        }
        const bayQuantities = {};
        Object.keys(bayDefinitions || {}).forEach(key => {
            const definition = bayDefinitions[key] || {};
            const bayName = String(definition.name || key).toLowerCase();
            if (!bayText) return;
            const escapedName = bayName.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
            const expression = new RegExp(escapedName + '(?:\\s*[\\(×x]?\\s*(\\d+))?', 'gi');
            let total = 0;
            let match;
            while ((match = expression.exec(bayText)) !== null) {
                total += match[1] ? parseInt(match[1], 10) : 1;
                if (!match[0].length) expression.lastIndex++;
            }
            if (total > 0) bayQuantities[key] = total;
        });
        const complementMatch = text.match(/Complement[:\s]+(\d+)/i);
        return { name, frameName, crewQuartersTier, bayText, bayQuantities, complement: complementMatch ? parseInt(complementMatch[1], 10) : null };
    }
};
if (typeof module !== 'undefined' && module.exports) module.exports = StatBlockParser;
