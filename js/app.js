$(document).ready(function() {
    // Initialize controls and load definitions without running the synchronous
    // layout/packing/geometry pipeline during page startup. Map generation is
    // performed only when the user explicitly requests it.
    MapController.init().then(function() {
        const canvas = document.getElementById('mapCanvas');
        if (canvas) {
            canvas.replaceChildren();
            const message = document.createElement('div');
            message.className = 'p-4 text-secondary';
            message.textContent = 'Configuration loaded. Select your ship options, then choose Generate Map.';
            canvas.appendChild(message);
        }
    }).catch(function(error) {
        console.error('Starship map initialization failed:', error);
        const canvas = document.getElementById('mapCanvas');
        if (canvas) {
            canvas.innerHTML = '';
            const message = document.createElement('div');
            message.className = 'p-4 text-warning';
            message.textContent = 'The ship map could not initialize: ' + (error && error.message ? error.message : 'required application data or scripts failed to load') + '. Check data/components.json and data/layouts.json, then reload.';
            canvas.appendChild(message);
        }
    });

    $(document).on('change', '#chkShowHull, #shipFrame, #layoutArchetype, #crewQuarters', function() {
        if (this.id === 'shipFrame') MapController.activeDeck = 1;
        MapController.renderMap();
    });

    $(document).on('change', '#shipName', function() {
        if (MapController.lastMapData) MapController.renderMap();
    });
});

// A map render changes the contents and scrollbars of its viewport. Only rerender
// when the actual browser viewport width changes materially, never on every resize
// event caused by layout/scrollbar recalculation.
let resizeTimer = null;
let lastViewportWidth = window.innerWidth;
$(window).on('resize', function() {
    const currentWidth = window.innerWidth;
    if (Math.abs(currentWidth - lastViewportWidth) < 32) return;
    lastViewportWidth = currentWidth;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function() {
        if (typeof MapController !== 'undefined' && MapController.isInitialized && !MapController._isRendering) {
            MapController.renderMap();
        }
    }, 300);
});
