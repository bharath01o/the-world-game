
const loading = document.getElementById("loading");
const errorBox = document.getElementById("error");

const streetPanel = document.getElementById("streetViewPanel");
const streetFrame = document.getElementById("streetFrame");

// GOOGLE MAPS API KEY
const GOOGLE_MAPS_API_KEY = "AQ.Ab8RN6JJ1ySdXOoSVeL5GqYKqRQDDkTPhhMg3ql3pgrFAp1VfQ";

// DEFAULT LOCATION: VIDHANA SOUDHA
const VIDHANA_SOUDHA = {
    lng: 77.5907,
    lat: 12.9796
};

let selectedLocation = { ...VIDHANA_SOUDHA };
let districtLoaded = false;
let stateLoaded = false;
let is3D = true;

// MAP INITIALIZATION
const map = new maplibregl.Map({
    container: "map",

    style: {
        version: 8,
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

        layers: [{
            id: "satellite",
            type: "raster",
            source: "satellite",
            paint: {
                "raster-fade-duration": 0
            }
        }]
    },

    center: [VIDHANA_SOUDHA.lng, VIDHANA_SOUDHA.lat],
    zoom: 17,
    pitch: 60,
    bearing: 0,
    minZoom: 3,
    maxZoom: 20,
    maxPitch: 80,
    renderWorldCopies: false
});

// MAP CONTROLS
map.addControl(new maplibregl.NavigationControl(), "top-right");
map.addControl(new maplibregl.ScaleControl(), "bottom-right");

// MAP LOADED
map.on("load", () => {
    console.log("India map loaded!");

    loading.textContent = "Loading map data...";

    map.once("idle", () => {
        loading.style.display = "none";
        openStreetView(VIDHANA_SOUDHA.lat, VIDHANA_SOUDHA.lng);
    });

    setTimeout(() => {
        loading.style.display = "none";
    }, 12000);

    addRoadsAndBuildings();
    loadStateBoundaries();
});

// ROADS AND 3D BUILDINGS
function addRoadsAndBuildings() {
    map.addSource("india-vector", {
        type: "vector",
        url: "https://tiles.openfreemap.org/planet"
    });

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

// GET BOUNDARY DATA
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
        throw new Error("Boundary GeoJSON unavailable");
    }

    return await geoResponse.json();
}

// STATE BOUNDARIES
async function loadStateBoundaries() {
    if (stateLoaded) return;

    try {
        const geojson = await getBoundaryData("ADM1");

        map.addSource("india-states", {
            type: "geojson",
            data: geojson
        });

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

    } catch (error) {
        console.error("State loading error:", error);
    }
}

// DISTRICT BOUNDARIES
async function loadDistrictBoundaries() {
    if (districtLoaded) return;

    try {
        const geojson = await getBoundaryData("ADM2");

        map.addSource("india-districts", {
            type: "geojson",
            data: geojson
        });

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

    } catch (error) {
        console.error("District loading error:", error);
    }
}

// AUTOMATIC DISTRICT LOADING
map.on("zoomend", () => {
    if (map.getZoom() >= 6) {
        loadDistrictBoundaries();
    }
});

// ZOOM IN
document.getElementById("zoomIn").onclick = () => {
    map.zoomIn({ duration: 400 });
};

// ZOOM OUT
document.getElementById("zoomOut").onclick = () => {
    map.zoomOut({ duration: 400 });
};

// 3D / 2D VIEW
document.getElementById("tilt").onclick = () => {
    is3D = !is3D;

    map.easeTo({
        pitch: is3D ? 60 : 0,
        bearing: is3D ? -10 : 0,
        duration: 800
    });
};

// RESET INDIA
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

// GOOGLE STREET VIEW
function openStreetView(lat, lng) {
    const status = document.getElementById("streetStatus");

    if (
        !GOOGLE_MAPS_API_KEY ||
        GOOGLE_MAPS_API_KEY === "YOUR_GOOGLE_MAPS_API_KEY"
    ) {
        streetPanel.style.display = "block";
        streetFrame.src = "about:blank";

        status.style.display = "block";
        status.textContent =
            "Add your Google Maps Embed API key to game.js. " +
            "You can open this location directly in Google Maps.";

        let fallback = document.getElementById("streetFallback");

        if (!fallback) {
            fallback = document.createElement("a");
            fallback.id = "streetFallback";
            fallback.target = "_blank";
            fallback.rel = "noopener noreferrer";
            fallback.textContent = "Open Vidhana Soudha in Google Street View";

            fallback.style.cssText =
                "position:absolute;bottom:14px;right:14px;z-index:2;" +
                "padding:10px 14px;background:#087dbb;color:white;" +
                "border-radius:7px;text-decoration:none;font:14px Arial";

            streetPanel.appendChild(fallback);
        }

        fallback.href =
            "https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=" +
            encodeURIComponent(lat + "," + lng);

        return;
    }

    status.style.display = "none";

    const fallbackLink = document.getElementById("streetFallback");
    if (fallbackLink) fallbackLink.remove();

    const url =
        "https://www.google.com/maps/embed/v1/streetview" +
        "?key=" + encodeURIComponent(GOOGLE_MAPS_API_KEY) +
        "&location=" + encodeURIComponent(lat + "," + lng) +
        "&heading=0&pitch=0&fov=90";

    streetFrame.src = url;
    streetPanel.style.display = "block";
}

// MAP CLICK AND POPUP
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
        selectedLocation.lat.toFixed(5) +
        ", " +
        selectedLocation.lng.toFixed(5);

    const button = document.createElement("button");
    button.textContent = "Open Street View";

    button.onclick = () => {
        openStreetView(
            selectedLocation.lat,
            selectedLocation.lng
        );
    };

    popupContent.appendChild(title);
    popupContent.appendChild(coordinates);
    popupContent.appendChild(button);

    new maplibregl.Popup()
        .setLngLat(event.lngLat)
        .setDOMContent(popupContent)
        .addTo(map);
});

// STREET VIEW BUTTON
document.getElementById("streetView").onclick = () => {
    openStreetView(
        selectedLocation.lat,
        selectedLocation.lng
    );
};

// CLOSE STREET VIEW
document.getElementById("closeStreetView").onclick = () => {
    streetPanel.style.display = "none";
    streetFrame.src = "about:blank";
};

// RESIZE
window.addEventListener("resize", () => {
    map.resize();
});

// ERROR HANDLING
map.on("error", (event) => {
    console.error("Map error:", event.error);
});
