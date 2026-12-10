
const loading = document.getElementById("loading");
const errorBox = document.getElementById("error");

// India map
const map = new maplibregl.Map({
    container: "map",

    style: "https://tiles.openfreemap.org/styles/liberty",

    center: [82.8, 22.5],

    zoom: 4.4,

    pitch: 55,

    bearing: -15,

    minZoom: 3,

    maxZoom: 19,

    maxPitch: 85,

    attributionControl: true
});

// Navigation
map.addControl(
    new maplibregl.NavigationControl({
        visualizePitch: true
    }),
    "top-right"
);

map.addControl(
    new maplibregl.ScaleControl(),
    "bottom-right"
);

// India boundaries
const indiaBounds = [
    [68.1, 6.5],
    [97.4, 35.7]
];

// Load map
map.on("load", () => {

    console.log("Map loaded successfully");

    loading.style.display = "none";

    const layers = map.getStyle().layers;

    // Find the first road/line layer.
    // Satellite imagery will be inserted below roads.
    const firstLine = layers.find(layer =>
        layer.type === "line"
    );

    // Add satellite imagery
    map.addSource("satellite", {
        type: "raster",

        tiles: [
            "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
        ],

        tileSize: 256,

        minzoom: 0,

        maxzoom: 19,

        attribution:
            "Imagery © Esri, Maxar, Earthstar Geographics"
    });

    map.addLayer({
        id: "satellite-layer",
        type: "raster",
        source: "satellite",
        paint: {
            "raster-opacity": 1,
            "raster-fade-duration": 300
        }
    }, firstLine ? firstLine.id : undefined);

    // Add 3D buildings using OpenFreeMap vector data
    if (map.getSource("openmaptiles")) {

        const labelLayer = layers.find(layer =>
            layer.type === "symbol" &&
            layer.layout &&
            layer.layout["text-field"]
        );

        map.addLayer({

            id: "india-buildings-3d",

            type: "fill-extrusion",

            source: "openmaptiles",

            "source-layer": "building",

            minzoom: 14,

            filter: [
                "all",
                ["has", "render_height"],
                ["!=", ["get", "hide_3d"], true]
            ],

            paint: {

                "fill-extrusion-color": "#c6c4bc",

                "fill-extrusion-height": [
                    "interpolate",
                    ["linear"],
                    ["zoom"],
                    14, 0,
                    15, ["get", "render_height"]
                ],

                "fill-extrusion-base": [
                    "coalesce",
                    ["get", "render_min_height"],
                    0
                ],

                "fill-extrusion-opacity": 0.85,

                "fill-extrusion-vertical-gradient": true
            }

        }, labelLayer ? labelLayer.id : undefined);

    }

});

// Error handling
map.on("error", (e) => {
    console.error("Map error:", e.error);

    if (loading.style.display !== "none") {
        errorBox.style.display = "block";
        errorBox.textContent =
            "Map loading failed. Check your internet connection and reload.";
        loading.style.display = "none";
    }
});

// Zoom in
document.getElementById("zoomIn").onclick = () => {
    map.zoomIn({ duration: 500 });
};

// Zoom out
document.getElementById("zoomOut").onclick = () => {
    map.zoomOut({ duration: 500 });
};

// 3D / 2D camera
let is3D = true;

document.getElementById("tilt").onclick = () => {

    is3D = !is3D;

    map.easeTo({
        pitch: is3D ? 60 : 0,
        bearing: is3D ? -15 : 0,
        duration: 1000
    });
};

// Reset India
document.getElementById("reset").onclick = () => {

    is3D = true;

    map.fitBounds(indiaBounds, {
        padding: 60,
        pitch: 55,
        bearing: -15,
        duration: 1500
    });
};

// Resize handling
window.addEventListener("resize", () => {
    map.resize();
});
