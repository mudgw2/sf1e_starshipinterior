// Display generation failures in a selectable Bootstrap toast instead of
// writing them into the map viewport, where they cannot be copied reliably.
function showGenerationErrorToast(message) {
    const container = document.getElementById('generationToastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = 'toast show bg-danger text-white border-0 mb-2';
    toast.setAttribute('role', 'alert');
    toast.setAttribute('aria-live', 'assertive');
    toast.setAttribute('aria-atomic', 'true');

    const header = document.createElement('div');
    header.className = 'toast-header bg-danger text-white border-0';
    const title = document.createElement('strong');
    title.className = 'me-auto';
    title.textContent = 'Generate Map Failed';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'btn-close btn-close-white';
    close.setAttribute('aria-label', 'Close');
    close.addEventListener('click', () => toast.remove());
    header.append(title, close);

    const body = document.createElement('div');
    body.className = 'toast-body d-flex align-items-start gap-2';
    const text = document.createElement('div');
    text.className = 'generation-error-message flex-grow-1';
    text.textContent = String(message || 'An unknown error occurred.');
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'btn btn-sm btn-outline-light flex-shrink-0';
    copy.innerHTML = '<i class="bi bi-clipboard me-1"></i>Copy';
    copy.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(text.textContent);
            copy.innerHTML = '<i class="bi bi-check2 me-1"></i>Copied';
        } catch (error) {
            const range = document.createRange();
            range.selectNodeContents(text);
            const selection = window.getSelection();
            selection.removeAllRanges();
            selection.addRange(range);
            copy.textContent = 'Select and copy';
        }
    });
    body.append(text, copy);
    toast.append(header, body);
    container.appendChild(toast);

    window.setTimeout(() => {
        if (toast.isConnected) toast.remove();
    }, 12000);
}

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
            showGenerationErrorToast(error?.message || 'Unknown error while generating the map.');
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
        showGenerationErrorToast(
            'The ship map could not initialize: ' +
            (error && error.message ? error.message : 'required application data or scripts failed to load') +
            '. Check data/components.json and data/layouts.json, then reload.'
        );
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
