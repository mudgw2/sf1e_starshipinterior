$(document).ready(function() {
    // Bind Generate Map before asynchronous data initialization. The control
    // remains responsive and reports initialization/generation failures.
    let mapInitPromise = null;
    const ensureMapInitialized = function() {
        if (MapController.isInitialized) return Promise.resolve();
        if (!mapInitPromise) {
            mapInitPromise = MapController.init().catch(function(error) {
                // A rejected promise must not poison every later retry.
                mapInitPromise = null;
                throw error;
            });
        }
        return mapInitPromise;
    };

    $(document).off('click.mapGenerate', '#btnGenerateMap').on('click.mapGenerate', '#btnGenerateMap', async function(event) {
        event.preventDefault();
        const button = this;
        if (button.disabled) return;
        const original = button.innerHTML;
        button.disabled = true;
        button.setAttribute('aria-busy', 'true');
        button.textContent = 'Generating…';
        try {
            await ensureMapInitialized();
            MapController.renderMap();
            if (!MapController.lastMapData) {
                throw new Error('The renderer did not produce map data. Check the browser console for the first error.');
            }
        } catch (error) {
            console.error('Generate Map failed:', error);
            const canvas = document.getElementById('mapCanvas');
            if (canvas) {
                canvas.replaceChildren();
                const message = document.createElement('div');
                message.className = 'p-3 text-danger';
                message.textContent = 'Generate Map failed: ' + (error?.message || 'unknown error');
                canvas.appendChild(message);
            }
        } finally {
            button.disabled = false;
            button.removeAttribute('aria-busy');
            button.innerHTML = original;
        }
    });

    // Initialize controls and load definitions without generating a map.
    ensureMapInitialized().then(function() {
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

    $(document).on('change', '#shipFrame, #layoutArchetype, #crewQuarters', function() {
        if (this.id === 'shipFrame') MapController.activeDeck = 1;
        MapController.renderMap();
    });

    // Hull visibility is presentation-only; reuse the generated geometry.
    $(document).on('change', '#chkShowHull', function() {
        MapController.renderPresentation();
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
            // Viewport changes affect presentation, not generated ship geometry.
            MapController.renderPresentation();
        }
    }, 300);
});
