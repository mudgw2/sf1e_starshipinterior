const MapFoundryExport = {
    buildPayload: function(mapData, imageData) {
        if (!mapData || !mapData.canvasDimensions || !Number.isFinite(mapData.gridScale) || mapData.gridScale <= 0) {
            throw new Error('Generate a valid map before exporting to Foundry.');
        }
        const scale = 32 / mapData.gridScale;
        const walls = (mapData.walls || []).map(wall => ({
            x1: Math.round(Number(wall.x1) * scale),
            y1: Math.round(Number(wall.y1) * scale),
            x2: Math.round(Number(wall.x2) * scale),
            y2: Math.round(Number(wall.y2) * scale),
            isDoor: Boolean(wall.isDoor || wall.door)
        }));
        return {
            ship_name: mapData.shipName || 'starship',
            image_data: imageData,
            grid_width: Math.max(1, Math.ceil(mapData.canvasDimensions.width / mapData.gridScale)),
            grid_height: Math.max(1, Math.ceil(mapData.canvasDimensions.height / mapData.gridScale)),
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
