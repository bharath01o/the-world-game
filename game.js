
const loading = document.getElementById("loading");
const errorBox = document.getElementById("error");

// ==================================
// FAST INDIA SATELLITE MAP
// ==================================

const map = new maplibregl.Map({

    container: "map",

    // Lightweight style: satellite loads first
    style: {
        version: 8,

        sources: {
            satellite: {
                type: "raster",

                tiles: [
                    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                ],

                tileSize: 256,
                minzoom: 0,
                maxzoom: 18,

                bounds: [67, 5, 99, 38],

                attribution: "Imagery © Esri"
            }
        },

        layers: [
            {
                id: "satellite",
                type: "raster",
                source: "satellite",

                paint: {
                    "raster-fade-duration": 0
                }
            }
        ]
    },

    center: [82.8, 22.5],

    zoom: 4,

    pitch: 40,

    bearing: -10,

    minZoom: 3,

    maxZoom: 18,

    maxPitch: 75,

    renderWorldCopies: false,

    attributionControl: true
});

// Controls
map.addControl(
    new maplibregl.NavigationControl(),
    "top-right"
);

map.addControl(
    new maplibregl.ScaleControl(),
    "bottom-right"
);

// ==================================
// LOADING MANAGEMENT
// ==================================

let satelliteReady = false;

function hideLoading() {
    if (satelliteReady) return;

    satelliteReady = true;
    loading.style.display = "none";
}

map.on("load", () => {

    loading.textContent = "Loading satellite imagery...";

    // Wait for the first map tiles
    map.once("idle", hideLoading);

    // Don't leave the loading screen forever
    setTimeout(() => {
        hideLoading();
    }, 12000);

    // Add roads and buildings after initial map
    // so they don't delay the first display.
    setTimeout(add3DLayers, 1000);
});

// ==================================
// ROADS AND 3D BUILDINGS
// ==================================

let layersAdded = false;

function add3DLayers() {

    if (layersAdded || !map.isStyleLoaded()) return;

    layersAdded = true;

    // Load vector map data separately
    map.addSource("india-vector", {

        type: "vector",

        url: "https://tiles.openfreemap.org/planet",

        maxzoom: 14

    });

    // Roads
    map.addLayer({

        id: "india-roads",

        type: "line",

        source: "india-vector",

        "source-layer": "transportation",

        minzoom: 6,

        paint: {

            "line-color": [
                "match",
                ["get", "class"],
                "motorway", "#ffca72",
                "trunk", "#ffe0a0",
                "primary", "#f5e6c5",
                "secondary", "#ded5c0",
                "#d4d0c5"
            ],

            "line-width": [
                "interpolate",
                ["linear"],
                ["zoom"],
                6, 0.4,
                12, 1.5,
                16, 4
            ],

            "line-opacity": 0.9
        }

    });

    // 3D buildings
    map.addLayer({

        id: "india-buildings",

        type: "fill-extrusion",

        source: "india-vector",

        "source-layer": "building",

        minzoom: 14,

        paint: {

            "fill-extrusion-color": "#c6c2b9",

            "fill-extrusion-height": [
                "interpolate",
                ["linear"],
                ["zoom"],
                14, 0,
                15, [
                    "coalesce",
                    ["to-number", ["get", "render_height"]],
                    ["to-number", ["get", "height"]],
                    8
                ]
            ],

            "fill-extrusion-base": [
                "coalesce",
                ["to-number", ["get", "render_min_height"]],
                ["to-number", ["get", "min_height"]],
                0
            ],

            "fill-extrusion-opacity": 0.85,

            "fill-extrusion-vertical-gradient": true
        }

    });

    console.log("3D layers added");
}

// ==================================
// ZOOM BUTTONS
// ==================================

document.getElementById("zoomIn").onclick = () => {
    map.zoomIn({ duration: 350 });
};

document.getElementById("zoomOut").onclick = () => {
    map.zoomOut({ duration: 350 });
};

// ==================================
// 3D CAMERA
// ==================================

let is3D = true;

document.getElementById("tilt").onclick = () => {

    is3D = !is3D;

    map.easeTo({

        pitch: is3D ? 60 : 0,

        bearing: is3D ? -10 : 0,

        duration: 700

    });
};

// ==================================
// RESET INDIA
// ==================================

document.getElementById("reset").onclick = () => {

    is3D = true;

    map.flyTo({

        center: [82.8, 22.5],

        zoom: 4,

        pitch: 40,

        bearing: -10,

        duration: 1200

    });
};

// ==================================
// ERROR HANDLING
// ==================================

map.on("error", (event) => {

    console.error("Map error:", event.error);

    errorBox.style.display = "block";

    errorBox.textContent =
        "Some map data failed to load. Check your internet connection.";

});

// ==================================
// RESIZE
// ==================================

window.addEventListener("resize", () => {
    map.resize();
});

