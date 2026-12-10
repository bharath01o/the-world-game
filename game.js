
const loading = document.getElementById("loading");
const errorBox = document.getElementById("error");

let selectedLocation = {
    lng: 77.5946,
    lat: 12.9716
};

let districtLoaded = false;
let stateLoaded = false;
let is3D = true;

// ========================================
// CREATE MAP
// ========================================

const map = new maplibregl.Map({

    container: "map",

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
                maxzoom: 19,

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

    pitch: 45,

    bearing: -10,

    minZoom: 3,

    maxZoom: 20,

    maxPitch: 80,

    renderWorldCopies: false

});

// Navigation controls

map.addControl(
    new maplibregl.NavigationControl(),
    "top-right"
);

// Scale control

map.addControl(
    new maplibregl.ScaleControl(),
    "bottom-right"
);

// ========================================
// MAP LOAD
// ========================================

map.on("load", () => {

    console.log("India map loaded");

    loading.textContent = "Loading map imagery...";

    map.once("idle", () => {
        loading.style.display = "none";
    });

    // Fallback if tiles are slow

    setTimeout(() => {
        loading.style.display = "none";
    }, 12000);

    // Add data layers

    addRoadsAndBuildings();

    loadStateBoundaries();

});

// ========================================
// ROADS AND BUILDINGS
// ========================================

function addRoadsAndBuildings() {

    map.addSource("india-vector", {

        type: "vector",

        url: "https://tiles.openfreemap.org/planet"

    });

    // Road network

    map.addLayer({

        id: "india-roads",

        type: "line",

        source: "india-vector",

        "source-layer": "transportation",

        minzoom: 7,

        paint: {

            "line-color": [

                "match",

                ["get", "class"],

                "motorway", "#ffb84d",

                "trunk", "#ffe0a0",

                "primary", "#fff1cf",

                "secondary", "#ffffff",

                "#eeeeee"

            ],

            "line-width": [

                "interpolate",

                ["linear"],

                ["zoom"],

                7, 0.5,

                12, 1.5,

                17, 4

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

            "fill-extrusion-color": "#d1c9b9",

            "fill-extrusion-height": [

                "coalesce",

                ["to-number", ["get", "render_height"]],

                ["to-number", ["get", "height"]],

                8

            ],

            "fill-extrusion-base": [

                "coalesce",

                ["to-number", ["get", "render_min_height"]],

                ["to-number", ["get", "min_height"]],

                0

            ],

            "fill-extrusion-opacity": 0.9

        }

    });

}

// ========================================
// LOAD ADMINISTRATIVE DATA
// ========================================

async function getBoundaryData(level) {

    const metadataURL =
        `https://www.geoboundaries.org/api/current/gbOpen/IND/${level}/`;

    const response = await fetch(metadataURL);

    if (!response.ok) {
        throw new Error("Boundary metadata unavailable");
    }

    const metadata = await response.json();

    const geoResponse = await fetch(metadata.gjDownloadURL);

    if (!geoResponse.ok) {
        throw new Error("GeoJSON unavailable");
    }

    return await geoResponse.json();

}

// ========================================
// STATE BOUNDARIES
// ========================================

async function loadStateBoundaries() {

    if (stateLoaded) return;

    stateLoaded = true;

    try {

        const geojson = await getBoundaryData("ADM1");

        map.addSource("india-states", {

            type: "geojson",

            data: geojson

        });

        // State outlines

        map.addLayer({

            id: "state-outlines",

            type: "line",

            source: "india-states",

            paint: {

                "line-color": "#ffffff",

                "line-width": 1.8,

                "line-opacity": 0.95

            }

        });

        // State names

        map.addLayer({

            id: "state-labels",

            type: "symbol",

            source: "india-states",

            layout: {

                "text-field": [

                    "coalesce",

                    ["get", "shapeName"],

                    ["get", "name"],

                    ["get", "NAME_1"],

                    ""

                ],

                "text-size": [

                    "interpolate",

                    ["linear"],

                    ["zoom"],

                    4, 10,

                    7, 15

                ],

                "text-font": ["Open Sans Bold"],

                "text-allow-overlap": false,

                "symbol-placement": "point"

            },

            paint: {

                "text-color": "#ffffff",

                "text-halo-color": "#17212c",

                "text-halo-width": 2

            },

            minzoom: 3.5,

            maxzoom: 8

        });

        console.log("State data loaded");

    } catch (error) {

        stateLoaded = false;

        console.error("State data error:", error);

    }

}

// ========================================
// DISTRICT BOUNDARIES
// ========================================

async function loadDistrictBoundaries() {

    if (districtLoaded) return;

    districtLoaded = true;

    try {

        console.log("Loading districts...");

        const geojson = await getBoundaryData("ADM2");

        map.addSource("india-districts", {

            type: "geojson",

            data: geojson

        });

        // District borders

        map.addLayer({

            id: "district-outlines",

            type: "line",

            source: "india-districts",

            minzoom: 6,

            paint: {

                "line-color": "#00e5ff",

                "line-width": 1,

                "line-opacity": 0.8

            }

        });

        // District names

        map.addLayer({

            id: "district-labels",

            type: "symbol",

            source: "india-districts",

            minzoom: 6.5,

            layout: {

                "text-field": [

                    "coalesce",

                    ["get", "shapeName"],

                    ["get", "name"],

                    ["get", "NAME_2"],

                    ""

                ],

                "text-size": [

                    "interpolate",

                    ["linear"],

                    ["zoom"],

                    7, 9,

                    12, 13,

                    16, 15

                ],

                "text-font": ["Open Sans Regular"],

                "text-allow-overlap": false,

                "symbol-placement": "point"

            },

            paint: {

                "text-color": "#ffffff",

                "text-halo-color": "#101820",

                "text-halo-width": 2

            }

        });

        console.log("District data loaded");

    } catch (error) {

        districtLoaded = false;

        console.error("District error:", error);

    }

}

// ========================================
// AUTOMATIC DISTRICT LOADING
// ========================================

map.on("zoomend", () => {

    if (map.getZoom() >= 6) {

        loadDistrictBoundaries();

    }

});

// ========================================
// ZOOM IN
// ========================================

document.getElementById("zoomIn").onclick = () => {

    map.zoomIn({
        duration: 400
    });

};

// ========================================
// ZOOM OUT
// ========================================

document.getElementById("zoomOut").onclick = () => {

    map.zoomOut({
        duration: 400
    });

};

// ========================================
// 3D VIEW
// ========================================

document.getElementById("tilt").onclick = () => {

    is3D = !is3D;

    map.easeTo({

        pitch: is3D ? 60 : 0,

        bearing: is3D ? -10 : 0,

        duration: 800

    });

};

// ========================================
// RESET INDIA
// ========================================

document.getElementById("reset").onclick = () => {

    is3D = true;

    map.flyTo({

        center: [82.8, 22.5],

        zoom: 4,

        pitch: 45,

        bearing: -10,

        duration: 1200

    });

};

// ========================================
// LOCATION SELECTION
// ========================================

map.on("click", (event) => {

    selectedLocation = {

        lng: event.lngLat.lng,

        lat: event.lngLat.lat

    };

    const popupContent = document.createElement("div");

    const title = document.createElement("strong");

    title.textContent = "Selected Location";

    const coordinates = document.createElement("p");

    coordinates.textContent =
        `${selectedLocation.lat.toFixed(5)}, ${selectedLocation.lng.toFixed(5)}`;

    const link = document.createElement("a");

    link.className = "street-link";

    link.textContent = "Open Street View";

    link.href =
        `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${selectedLocation.lat},${selectedLocation.lng}`;

    link.target = "_blank";

    link.rel = "noopener noreferrer";

    popupContent.appendChild(title);

    popupContent.appendChild(coordinates);

    popupContent.appendChild(link);

    new maplibregl.Popup()

        .setLngLat(event.lngLat)

        .setDOMContent(popupContent)

        .addTo(map);

});

// ========================================
// STREET VIEW BUTTON
// ========================================

document.getElementById("streetView").onclick = () => {

    const url =
        `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${selectedLocation.lat},${selectedLocation.lng}`;

    window.open(url, "_blank", "noopener,noreferrer");

};

// ========================================
// RESIZE
// ========================================

window.addEventListener("resize", () => {

    map.resize();

});

// ========================================
// ERROR HANDLING
// ========================================

map.on("error", (event) => {

    console.error("Map error:", event.error);

});
