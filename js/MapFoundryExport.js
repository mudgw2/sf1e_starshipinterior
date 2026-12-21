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

        return {
            ship_name: mapData.shipName || 'starship',
            image_data: imageData,
            grid_width: Math.max(1, gridWidth),
            grid_height: Math.max(1, gridHeight),
            walls_data: JSON.stringify(walls)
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
            const body = new FormData();
            Object.entries(payload).forEach(([key, value]) => body.append(key, String(value)));
            const response = await fetch('index.php?action=export_scene', { method: 'POST', body, headers: { Accept: 'application/json' } });
            let result;
            try { result = await response.json(); }
            catch (_) { throw new Error('The server returned an invalid response. Check PHP/server logs.'); }
            if (!response.ok || !result.success) throw new Error(result.error || 'Foundry export failed.');
            controller.showGenerationToast('success', 'Foundry export created: ' + result.json_file + ' and ' + result.image_file + '. Copy both files into your Foundry Data worlds/<world>/scenes directory or configured export location.', 9000);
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
