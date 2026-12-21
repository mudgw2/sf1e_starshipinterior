$(document).ready(function() {
    MapController.init().then(function() {
        MapController.renderMap();
    }).catch(function(error) {
        console.error('Starship map initialization failed:', error);
        const canvas = document.getElementById('mapCanvas');
        if (canvas) {
            canvas.innerHTML = '';
            const message = document.createElement('div');
            message.className = 'p-4 text-warning';
            message.textContent = 'The ship map could not initialize: ' + (error && error.message ? error.message : 'required application data or scripts failed to load') + '. Check the browser console and verify that data/components.json and data/layouts.json are accessible.';
            canvas.appendChild(message);
        }
    });

    $(document).on('change', '#chkShowHull', function() {
        MapController.renderMap();
    });

    $(document).on('change', '#shipFrame', function() {
        MapController.activeDeck = 1;
        MapController.renderMap();
    });

    $(document).on('change', '#layoutArchetype', function() {
        MapController.renderMap();
    });

    $(document).on('change', '#crewQuarters', function() {
        MapController.renderMap();
    });

    $(document).on('change', '#shipName', function() {
        if (MapController.lastMapData) {
            MapController.renderMap();
        }
    });
});

let resizeTimer;
$(window).on('resize', function() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function() {
        if (typeof MapController !== 'undefined' && typeof MapController.renderMap === 'function') {
            MapController.renderMap();
        }
    }, 150);
});