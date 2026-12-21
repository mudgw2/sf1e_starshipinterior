const MapNavigation = {
    bindPanEvents: function(controller) {
        const $canvas = $('#mapCanvas');
        if (!$canvas.length) return;
        $canvas.css({ cursor: 'grab', overflow: 'auto', userSelect: 'none' });
        $canvas.off('mousedown');
        $(document).off('mousemove.mapPan mouseup.mapPan');
        $canvas.on('mousedown', (e) => {
            if ($(e.target).closest('button,select,input').length) return;
            controller.isDragging = true;
            $canvas.css('cursor', 'grabbing');
            controller.startX = e.clientX;
            controller.startY = e.clientY;
            controller.scrollLeft = $canvas.scrollLeft();
            controller.scrollTop = $canvas.scrollTop();
        });
        $(document).on('mousemove.mapPan', (e) => {
            if (!controller.isDragging) return;
            e.preventDefault();
            $canvas.scrollLeft(controller.scrollLeft - (e.clientX - controller.startX));
            $canvas.scrollTop(controller.scrollTop - (e.clientY - controller.startY));
        });
        $(document).on('mouseup.mapPan', () => {
            if (controller.isDragging) {
                controller.isDragging = false;
                $canvas.css('cursor', 'grab');
            }
        });
    },

    bindMapNavigation: function(controller) {
        $(document).off('click', '#btnMapZoomIn').on('click', '#btnMapZoomIn', () => this.setMapZoom(controller, controller.mapZoom + 0.15));
        $(document).off('click', '#btnMapZoomOut').on('click', '#btnMapZoomOut', () => this.setMapZoom(controller, controller.mapZoom - 0.15));
        $(document).off('click', '#mapZoomLevel').on('click', '#mapZoomLevel', () => this.setMapZoom(controller, 1));
        $(document).off('click', '#btnMapZoomReset').on('click', '#btnMapZoomReset', () => this.setMapZoom(controller, 1));
        $(document).off('click', '#btnMapFit').on('click', '#btnMapFit', () => this.fitMapToViewport(controller));

        const $viewport = $('#mapCanvas');
        $viewport.off('wheel.mapZoom').on('wheel.mapZoom', (e) => {
            const original = e.originalEvent;
            if (!original || !(original.ctrlKey || original.metaKey)) return;
            e.preventDefault();
            const oldZoom = controller.mapZoom;
            const nextZoom = this.clampMapZoom(controller, oldZoom + (original.deltaY < 0 ? 0.1 : -0.1));
            if (nextZoom === oldZoom) return;
            const rect = $viewport[0].getBoundingClientRect();
            const px = original.clientX - rect.left + $viewport.scrollLeft();
            const py = original.clientY - rect.top + $viewport.scrollTop();
            const ratio = nextZoom / oldZoom;
            this.setMapZoom(controller, nextZoom, false);
            $viewport.scrollLeft(Math.max(0, px * ratio - (original.clientX - rect.left)));
            $viewport.scrollTop(Math.max(0, py * ratio - (original.clientY - rect.top)));
        });
    },

    clampMapZoom: function(controller, zoom) {
        return Math.max(controller.minMapZoom, Math.min(controller.maxMapZoom, Math.round(zoom * 100) / 100));
    },

    setMapZoom: function(controller, zoom, updateLabel = true) {
        controller.mapZoom = this.clampMapZoom(controller, zoom);
        const $wrap = $('#mapCanvas .map-render-wrapper');
        if ($wrap.length && controller.lastMapData) {
            const width = controller.lastMapData.canvasDimensions.width;
            const height = controller.lastMapData.canvasDimensions.height;
            $wrap.css({ width: width * controller.mapZoom + 'px', height: height * controller.mapZoom + 'px' });
            $wrap.children('canvas').css({ transform: 'scale(' + controller.mapZoom + ')', transformOrigin: 'top left' });
        }
        if (updateLabel) $('#mapZoomLevel').text(Math.round(controller.mapZoom * 100) + '%');
        $('#btnMapZoomOut').prop('disabled', controller.mapZoom <= controller.minMapZoom);
        $('#btnMapZoomIn').prop('disabled', controller.mapZoom >= controller.maxMapZoom);
        return controller.mapZoom;
    },

    fitMapToViewport: function(controller) {
        if (!controller.lastMapData) return;
        const $viewport = $('#mapCanvas');
        const dimensions = controller.lastMapData.canvasDimensions;
        const availableWidth = Math.max(1, $viewport.innerWidth() - 12);
        const availableHeight = Math.max(1, $viewport.innerHeight() - 12);
        const fit = Math.min(availableWidth / dimensions.width, availableHeight / dimensions.height, 1);
        this.setMapZoom(controller, this.clampMapZoom(controller, fit));
        $viewport.scrollLeft(0).scrollTop(0);
    }
};

if (typeof module !== 'undefined' && module.exports) module.exports = MapNavigation;
