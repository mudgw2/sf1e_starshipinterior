$(document).ready(function() {
    MapController.init().then(function() {
        MapController.renderMap();
    }).catch(function(error) {
        console.error('Starship map initialization failed:', error);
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