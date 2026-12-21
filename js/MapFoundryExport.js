const MapFoundryExport = {
    MAX_GRID_DIMENSION: 500,
    MAX_WALLS: 20000,

    buildPayload: function(mapData, imageData) {
        const dimensions = mapData?.canvasDimensions;
        if (!mapData || !dimensions ||
            !Number.isFinite(mapData.gridScale) || mapData.gridScale <= 0 ||
            !Number.isFinite(dimensions.width) || !Number.isFinite(dimensions.height) ||
            dimensions.width <= 0 || dimensions.height <= 0) {
            throw new Error('Generate a valid map with positive canvas dimensions before exporting to Foundry.');
        }

        if (typeof imageData !== 'string' ||
            !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/i.test(imageData)) {
            throw new Error('Foundry export requires a valid PNG, JPEG, or WebP image data URI.');
        }

        const gridWidth = Math.ceil(dimensions.width / mapData.gridScale);
        const gridHeight = Math.ceil(dimensions.height / mapData.gridScale);
        if (gridWidth < 1 || gridHeight < 1 ||
            gridWidth > this.MAX_GRID_DIMENSION || gridHeight > this.MAX_GRID_DIMENSION) {
            throw new Error('Foundry export dimensions must be between 1 and 500 grid squares per side.');
        }

        const sourceWalls = mapData.walls || [];
        if (!Array.isArray(sourceWalls) || sourceWalls.length > this.MAX_WALLS) {
            throw new Error('Foundry export supports no more than 20,000 wall segments.');
        }

        const scale = 32 / mapData.gridScale;
        const walls = sourceWalls.map((wall, index) => {
            if (!wall || !['x1', 'y1', 'x2', 'y2'].every(key =>
                Number.isFinite(Number(wall[key])))) {
                throw new Error('Wall segment ' + (index + 1) + ' has invalid coordinates; export was stopped.');
            }
            return {
                x1: Math.round(Number(wall.x1) * scale),
                y1: Math.round(Number(wall.y1) * scale),
                x2: Math.round(Number(wall.x2) * scale),
                y2: Math.round(Number(wall.y2) * scale),
                isDoor: Boolean(wall.isDoor || wall.door)
            };
        }).filter(wall => wall.x1 !== wall.x2 || wall.y1 !== wall.y2);

        const report = this.validateScene({
            width: gridWidth * 32,
            height: gridHeight * 32,
            walls
        });

        return {
            ship_name: mapData.shipName || 'starship',
            image_data: imageData,
            grid_width: gridWidth,
            grid_height: gridHeight,
            walls_data: JSON.stringify(walls),
            validation_report: report
        };
    },

    validateScene: function(scene) {
        const walls = Array.isArray(scene.walls) ? scene.walls : [];
        const width = scene.width;
        const height = scene.height;
        const seen = new Set();
        let duplicateCount = 0;
        let outOfBoundsCount = 0;
        let doorCount = 0;

        walls.forEach(wall => {
            if (wall.isDoor) doorCount++;
            const forward = [wall.x1, wall.y1, wall.x2, wall.y2].join(',');
            const reverse = [wall.x2, wall.y2, wall.x1, wall.y1].join(',');
            if (seen.has(forward) || seen.has(reverse)) duplicateCount++;
            else { seen.add(forward); seen.add(reverse); }

            if ([wall.x1, wall.y1, wall.x2, wall.y2].some(value =>
                value < 0 || value > width && (value === wall.x1 || value === wall.x2) ||
                value > height && (value === wall.y1 || value === wall.y2))) {
                outOfBoundsCount++;
            }
        });

        const checks = [
            { key: 'canvas', label: 'Canvas dimensions', status: 'pass', detail: width + ' × ' + height + ' px' },
            { key: 'grid', label: 'Foundry grid', status: 'pass', detail: (width / 32) + ' × ' + (height / 32) + ' squares at 32 px' },
            { key: 'walls', label: 'Wall geometry', status: walls.length ? 'pass' : 'warning', detail: walls.length + ' wall segments' },
            { key: 'doors', label: 'Door markers', status: doorCount ? 'pass' : 'warning', detail: doorCount + ' door segments' },
            { key: 'bounds', label: 'Wall bounds', status: outOfBoundsCount ? 'warning' : 'pass', detail: outOfBoundsCount + ' segments outside canvas bounds' },
            { key: 'duplicates', label: 'Duplicate walls', status: duplicateCount ? 'warning' : 'pass', detail: duplicateCount + ' duplicate segments' }
        ];
        const warnings = checks.filter(check => check.status === 'warning');
        return {
            valid: true,
            status: warnings.length ? 'warning' : 'pass',
            summary: warnings.length ? warnings.length + ' item(s) need review' : 'All pre-export checks passed',
            wall_count: walls.length,
            door_count: doorCount,
            checks,
            warnings
        };
    },

    exportScene: async function(controller) {
        if (!controller || !controller.lastMapData) {
            controller?.showGenerationToast('warning', 'Generate a map before exporting to Foundry.');
            return false;
        }
        const button = document.getElementById('btnExportFoundry');
        if (button?.disabled) return false;
        if (button) { button.disabled = true; button.setAttribute('aria-busy', 'true'); }
        try {
            const mapData = controller.lastMapData;
            const canvas = MapRenderer.renderToCanvas(mapData, {
                forExport: true,
                showHull: controller.isShowHullEnabled(),
                showGrid: controller.isShowGridEnabled(),
                showLabels: controller.isShowRoomLabelsEnabled()
            });
            const payload = this.buildPayload(mapData, canvas.toDataURL('image/png'));
            const report = payload.validation_report;
            const body = new FormData();
            Object.entries(payload).filter(([key]) => key !== 'validation_report')
                .forEach(([key, value]) => body.append(key, String(value)));
            const response = await fetch('index.php?action=export_scene', { method: 'POST', body, headers: { Accept: 'application/json' } });
            let result;
            try { result = await response.json(); }
            catch (_) { throw new Error('The server returned an invalid response. Check PHP/server logs.'); }
            if (!response.ok || !result.success) throw new Error(result.error || 'Foundry export failed.');

            result.validation_report = report;
            const warningText = report.warnings.length
                ? ' Review: ' + report.warnings.map(item => item.label + ' (' + item.detail + ')').join('; ') + '.'
                : ' All pre-export checks passed.';
            controller.showGenerationToast(report.status === 'warning' ? 'warning' : 'success',
                'Foundry export created: ' + result.json_file + ' and ' + result.image_file +
                '. ' + report.wall_count + ' walls, ' + report.door_count + ' doors.' + warningText +
                ' Copy both files into your Foundry Data worlds/<world>/scenes directory or configured export location.', 12000);
            return result;
        } catch (error) {
            console.error('Foundry scene export failed:', error);
            controller.showGenerationToast('danger', error.message || 'Foundry scene export failed.', 9000);
            return false;
        } finally {
            if (button) { button.disabled = false; button.removeAttribute('aria-busy'); }
        }
    }
};

if (typeof module !== 'undefined' && module.exports) module.exports = MapFoundryExport;
