
const loading = document.getElementById("loading");
const errorBox = document.getElementById("error");

let selectedLocation = {
    lng: 77.5946,
    lat: 12.9716
};

let districtLoaded = false;
let stateLoaded = false;
let is3D = true;

// ======================================
// MAP INITIALIZATION
// ======================================

const map = new maplibregl.Map({

    container: "map",

    style: {
        version: 8,

        // Required for text labels
        glyphs: "https://fonts.openmaptiles.org/{fontstack}/{range}.pbf",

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

// Navigation
map.addControl(
    new maplibregl.NavigationControl(),
    "top-right"
);

// Scale
map.addControl(
    new maplibregl.ScaleControl(),
    "bottom-right"
);

// ======================================
// MAP LOADED
// ======================================

map.on("load", () => {

    console.log("India map loaded!");

    loading.textContent = "Loading map data...";

    map.once("idle", () => {
        loading.style.display = "none";
    });

    // Loading fallback
    setTimeout(() => {
        loading.style.display = "none";
    }, 12000);

    addRoadsAndBuildings();

    loadStateBoundaries();

});

// ======================================
// ROADS AND BUILDINGS
// ======================================

function addRoadsAndBuildings() {

    map.addSource("india-vector", {

        type: "vector",

        url: "https://tiles.openfreemap.org/planet"

    });

    // Roads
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

// ======================================
// ADMINISTRATIVE BOUNDARY DATA
// ======================================

async function getBoundaryData(level) {

    const metadataURL =
        `https://www.geoboundaries.org/api/current/gbOpen/IND/${level}/`;

    const response = await fetch(metadataURL);

    if (!response.ok) {
        throw new Error("Could not download boundary metadata");
    }

    const metadata = await response.json();

    const geoResponse = await fetch(metadata.gjDownloadURL);

    if (!geoResponse.ok) {
        throw new Error("Could not download GeoJSON");
    }

    return await geoResponse.json();

}

// ======================================
// FIND NAME FIELD
// ======================================

function getNameField(properties) {

    const possibleFields = [
        "shapeName",
        "NAME_1",
        "NAME_2",
        "name",
        "NAME",
        "admin",
        "district",
        "state"
    ];

    return possibleFields.find(field => {
        return typeof properties[field] === "string" &&
               properties[field].trim() !== "";
    });

}

// ======================================
// LOAD STATES
// ======================================

async function loadStateBoundaries() {

    if (stateLoaded) return;

    try {

        const geojson = await getBoundaryData("ADM1");

        console.log(
            "State properties:",
            geojson.features[0]?.properties
        );

        map.addSource("india-states", {
            type: "geojson",
            data: geojson
        });

        // State boundaries
        map.addLayer({

            id: "state-outlines",

            type: "line",

            source: "india-states",

            paint: {
                "line-color": "#ffffff",
                "line-width": 2,
                "line-opacity": 1
            }

        });

        // State labels
        map.addLayer({

            id: "state-labels",

            type: "symbol",

            source: "india-states",

            layout: {

                "text-field": [
                    "coalesce",
                    ["get", "shapeName"],
                    ["get", "NAME_1"],
                    ["get", "name"],
                    ["get", "NAME"],
                    ""
                ],

                "text-font": ["Noto Sans Regular"],

                "text-size": [
                    "interpolate",
                    ["linear"],
                    ["zoom"],
                    3, 10,
                    5, 13,
                    8, 16,
                    12, 18
                ],

                "text-allow-overlap": true,

                "text-ignore-placement": true,

                "symbol-placement": "point"

            },

            paint: {

                "text-color": "#ffffff",

                "text-halo-color": "#17212c",

                "text-halo-width": 2.5

            },

            minzoom: 3,

            maxzoom: 20

        });

        stateLoaded = true;

        console.log("States loaded!");

    } catch (error) {

        console.error("State error:", error);

    }

}

// ======================================
// LOAD DISTRICTS
// ======================================

async function loadDistrictBoundaries() {

    if (districtLoaded) return;

    try {

        const geojson = await getBoundaryData("ADM2");

        console.log(
            "District properties:",
            geojson.features[0]?.properties
        );

        map.addSource("india-districts", {

            type: "geojson",

            data: geojson

        });

        // District boundaries
        map.addLayer({

            id: "district-outlines",

            type: "line",

            source: "india-districts",

            minzoom: 6,

            paint: {

                "line-color": "#00e5ff",

                "line-width": 1.2,

                "line-opacity": 0.9

            }

        });

        // District names
        map.addLayer({

            id: "district-labels",

            type: "symbol",

            source: "india-districts",

            minzoom: 6,

            layout: {

                "text-field": [
                    "coalesce",
                    ["get", "shapeName"],
                    ["get", "NAME_2"],
                    ["get", "name"],
                    ["get", "NAME"],
                    ""
                ],

                "text-font": ["Noto Sans Regular"],

                "text-size": [
                    "interpolate",
                    ["linear"],
                    ["zoom"],
                    6, 9,
                    9, 12,
                    13, 15,
                    17, 17
                ],

                "text-allow-overlap": true,

                "text-ignore-placement": true,

                "symbol-placement": "point"

            },

            paint: {

                "text-color": "#ffffff",

                "text-halo-color": "#101820",

                "text-halo-width": 2.5

            }

        });

        districtLoaded = true;

        console.log("Districts loaded!");

    } catch (error) {

        console.error("District error:", error);

    }

}

// ======================================
// AUTOMATIC DISTRICT LOADING
// ======================================

map.on("zoomend", () => {

    if (map.getZoom() >= 6) {

        loadDistrictBoundaries();

    }

});

// ======================================
// ZOOM IN
// ======================================

document.getElementById("zoomIn").onclick = () => {

    map.zoomIn({
        duration: 400
    });

};

// ======================================
// ZOOM OUT
// ======================================

document.getElementById("zoomOut").onclick = () => {

    map.zoomOut({
        duration: 400
    });

};

// ======================================
// 3D VIEW
// ======================================

document.getElementById("tilt").onclick = () => {

    is3D = !is3D;

    map.easeTo({

        pitch: is3D ? 60 : 0,

        bearing: is3D ? -10 : 0,

        duration: 800

    });

};

// ======================================
// RESET INDIA
// ======================================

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

// ======================================
// SELECT LOCATION
// ======================================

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

    link.textContent = "Open Google Street View";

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

// ======================================
// STREET VIEW
// ======================================

document.getElementById("streetView").onclick = () => {

    const url =
        `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${selectedLocation.lat},${selectedLocation.lng}`;

    window.open(url, "_blank", "noopener,noreferrer");

};

// ======================================
// RESIZE
// ======================================

window.addEventListener("resize", () => {

    map.resize();

});

// ======================================
// ERROR HANDLING
// ======================================

map.on("error", (event) => {

    console.error("Map error:", event.error);

});
