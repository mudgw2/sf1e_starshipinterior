const MapExport = {
    createPngFilename: function(shipName) {
        const safeName = String(shipName || 'starship')
            .replace(/[^a-zA-Z0-9_\- ]/g, '').trim() || 'starship';
        return safeName.replace(/\s+/g, '_') + '_interior.png';
    },

    exportPNG: function(controller) {
        if (!controller.lastMapData) {
            alert('Generate a layout first.');
            return false;
        }
        try {
            const showHull = controller.isShowHullEnabled();
            const exportCanvas = MapRenderer.renderToCanvas(
                controller.lastMapData,
                {
                    forExport: true,
                    showHull,
                    showGrid: controller.isShowGridEnabled(),
                    showLabels: controller.isShowRoomLabelsEnabled()
                }
            );
            const filename = this.createPngFilename($('#shipName').val());
            const link = document.createElement('a');
            link.download = filename;
            link.href = exportCanvas.toDataURL('image/png');
            document.body.appendChild(link);
            link.click();
            link.remove();
            return true;
        } catch (err) {
            console.error('PNG export failed:', err);
            alert('The map could not be exported. See the browser console for details.');
            return false;
        }
    }
};

if (typeof module !== 'undefined' && module.exports) module.exports = MapExport;
