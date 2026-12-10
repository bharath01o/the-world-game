
// =====================================
// INDIA 3D INTERACTIVE MAP
// =====================================

// Create map
const map = new maplibregl.Map({
    container: 'map',

    style: 'https://tiles.openfreemap.org/styles/liberty',

    center: [82.8, 22.9],

    zoom: 4.2,

    pitch: 55,

    bearing: -10,

    minZoom: 3,

    maxZoom: 19,

    maxPitch: 85
});

// Navigation controls
map.addControl(
    new maplibregl.NavigationControl({
        visualizePitch: true
    }),
    'top-right'
);

// Scale control
map.addControl(
    new maplibregl.ScaleControl(),
    'bottom-right'
);

// =====================================
// INDIA BOUNDARIES
// =====================================

const indiaBounds = [
    [68.1, 6.5],
    [97.4, 35.7]
];

// =====================================
// 3D BUILDINGS
// =====================================

map.on('load', () => {

    console.log('India 3D map loaded!');

    const layers = map.getStyle().layers;

    // Find the existing building source
    const buildingLayer = layers.find(layer =>
        layer['source-layer'] === 'building'
    );

    if (buildingLayer) {

        const source = buildingLayer.source;
        const sourceLayer = buildingLayer['source-layer'];

        // Place buildings underneath map labels
        const labelLayer = layers.find(layer =>
            layer.type === 'symbol'
        );

        map.addLayer({

            id: 'india-3d-buildings',

            source: source,

            'source-layer': sourceLayer,

            type: 'fill-extrusion',

            minzoom: 13,

            filter: ['has', 'height'],

            paint: {

                // Building height
                'fill-extrusion-height': [
                    'coalesce',
                    ['to-number', ['get', 'render_height']],
                    ['to-number', ['get', 'height']],
                    8
                ],

                // Building base height
                'fill-extrusion-base': [
                    'coalesce',
                    ['to-number', ['get', 'render_min_height']],
                    ['to-number', ['get', 'min_height']],
                    0
                ],

                // Building color
                'fill-extrusion-color': [
                    'coalesce',
                    ['get', 'colour'],
                    '#b7c5d3'
                ],

                // Building opacity
                'fill-extrusion-opacity': 0.9,

                // Building vertical edges
                'fill-extrusion-vertical-gradient': true
            }

        }, labelLayer ? labelLayer.id : undefined);

    } else {
        console.warn('Building source not found in map style.');
    }

});

// =====================================
// ZOOM IN
// =====================================

document.getElementById('zoomIn').addEventListener('click', () => {

    map.zoomIn({
        duration: 500
    });

});

// =====================================
// ZOOM OUT
// =====================================

document.getElementById('zoomOut').addEventListener('click', () => {

    map.zoomOut({
        duration: 500
    });

});

// =====================================
// 3D VIEW
// =====================================

let is3D = true;

document.getElementById('tilt').addEventListener('click', () => {

    is3D = !is3D;

    map.easeTo({

        pitch: is3D ? 65 : 0,

        bearing: is3D ? -10 : 0,

        duration: 1000

    });

});

// =====================================
// RESET INDIA MAP
// =====================================

document.getElementById('reset').addEventListener('click', () => {

    is3D = true;

    map.fitBounds(indiaBounds, {

        padding: 60,

        pitch: 55,

        bearing: -10,

        duration: 1500

    });

});

// =====================================
// MAP CLICK INFORMATION
// =====================================

map.on('click', (event) => {

    const coordinates = event.lngLat;

    console.log(
        'Location:',
        coordinates.lat,
        coordinates.lng
    );

});

// =====================================
// MAP ERROR HANDLING
// =====================================

map.on('error', (event) => {

    console.error('Map error:', event.error);

});
