const STORAGE_KEY = "real_earth_explorer_custom_places";
// Note: MapLibre uses [lng, lat] order
const DEFAULT_VIEW = { center: [77.5909, 12.9797], zoom: 16, pitch: 60, bearing: -20 };

// 1. Initialize 3D Map using free OpenFreeMap vector tiles (supports 3D buildings)
const STYLES = {
  buildings3d: "https://tiles.openfreemap.org/styles/bright",
  satellite: {
    version: 8,
    sources: {
      esri: {
        type: "raster",
        tiles: [
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
        ],
        tileSize: 256,
        attribution: "Tiles &copy; Esri"
      }
    },
    layers: [{ id: "esri-sat", type: "raster", source: "esri" }]
  }
};

const map = new maplibregl.Map({
  container: "map",
  style: STYLES.buildings3d,
  center: DEFAULT_VIEW.center,
  zoom: DEFAULT_VIEW.zoom,
  pitch: DEFAULT_VIEW.pitch,
  bearing: DEFAULT_VIEW.bearing,
  antialias: true
});

map.addControl(new maplibregl.NavigationControl(), "bottom-right");

// 2. Add 3D Building Extrusion Layer whenever the vector style loads
function add3DBuildings() {
  if (!map.getSource("openmaptiles") || map.getLayer("3d-buildings")) return;

  map.addLayer({
    id: "3d-buildings",
    source: "openmaptiles",
    "source-layer": "building",
    type: "fill-extrusion",
    minzoom: 14,
    paint: {
      "fill-extrusion-color": [
        "interpolate",
        ["linear"],
        ["get", "render_height"],
        0, "#cbd5e1",
        30, "#94a3b8",
        80, "#64748b"
      ],
      "fill-extrusion-height": [
        "coalesce",
        ["get", "render_height"],
        12
      ],
      "fill-extrusion-base": [
        "coalesce",
        ["get", "render_min_height"],
        0
      ],
      "fill-extrusion-opacity": 0.9
    }
  });
}

map.on("style.load", () => {
  add3DBuildings();
  renderMarkers();
});

// 3. Default Real Places Dataset ([lat, lng])
const defaultPlaces = [
  {
    name: "Vidhana Soudha",
    category: "building",
    coords: [12.9797, 77.5909],
    zoom: 17,
    desc: "Iconic Neo-Dravidian granite legislative building surrounded by Cubbon Park greenery.",
    image: "https://images.unsplash.com/photo-1596176530529-78163a4f7af2?auto=format&fit=crop&w=600&q=80"
  },
  {
    name: "Mysore Palace",
    category: "building",
    coords: [12.3052, 76.6552],
    zoom: 17,
    desc: "Historic Indo-Saracenic royal residence with ornate domes, courtyards, and gardens.",
    image: "https://images.unsplash.com/photo-1600100397608-e8a0f9d4a6f4?auto=format&fit=crop&w=600&q=80"
  },
  {
    name: "Nandi Hills",
    category: "nature",
    coords: [13.3702, 77.6835],
    zoom: 14,
    desc: "Ancient hill fortress famous for misty sunrise peaks, winding roads, and forested slopes.",
    image: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=600&q=80"
  },
  {
    name: "Jog Falls",
    category: "nature",
    coords: [14.2294, 74.8124],
    zoom: 15,
    desc: "One of India's tallest plunge waterfalls flowing through lush Western Ghats forest.",
    image: "https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=600&q=80"
  }
];

function loadCustomPlaces() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveCustomPlaces(items) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

let allPlaces = [...defaultPlaces, ...loadCustomPlaces()];
let activeFilter = "all";
let searchQuery = "";
let addPinMode = false;
let pendingCoords = null;
let currentMarkers = [];

function escapeHTML(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function renderMarkers() {
  currentMarkers.forEach((m) => m.remove());
  currentMarkers = [];

  const filtered = allPlaces.filter((p) => {
    const matchesCat = activeFilter === "all" || p.category === activeFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q || p.name.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  filtered.forEach((place) => {
    const [lat, lng] = place.coords;
    const mapsUrl = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}`;
    const fallbackImg =
      "https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=600&q=80";

    const popup = new maplibregl.Popup({ offset: 25 }).setHTML(`
      <img class="popup-img" src="${escapeHTML(place.image || fallbackImg)}" alt="${escapeHTML(place.name)}" onerror="this.src='${fallbackImg}'" />
      <div class="popup-body">
        <h3>${escapeHTML(place.name)}</h3>
        <p>${escapeHTML(place.desc)}</p>
        <a class="popup-link" href="${mapsUrl}" target="_blank" rel="noopener noreferrer">Open Street View</a>
      </div>
    `);

    const marker = new maplibregl.Marker({
      color: place.category === "nature" ? "#22c55e" : "#38bdf8"
    })
      .setLngLat([lng, lat])
      .setPopup(popup)
      .addTo(map);

    currentMarkers.push(marker);
  });
}

// Filters
document.querySelectorAll("#categoryFilters .btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#categoryFilters .btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    activeFilter = btn.dataset.filter;
    renderMarkers();
  });
});

// Search
document.getElementById("searchInput").addEventListener("input", (e) => {
  searchQuery = e.target.value;
  renderMarkers();
});

// Switch between 3D Buildings and Satellite
document.querySelectorAll("#layerSwitch .layer-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#layerSwitch .layer-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    map.setStyle(STYLES[btn.dataset.layer]);
  });
});

// Reset 3D View
document.getElementById("resetViewBtn").addEventListener("click", () => {
  map.flyTo({ ...DEFAULT_VIEW, duration: 1200 });
});

// Add Custom Pin Mode
const pinBanner = document.getElementById("pinBanner");
const pinModal = document.getElementById("pinModal");
const coordsPreview = document.getElementById("coordsPreview");
const pinForm = document.getElementById("pinForm");

function setAddPinMode(enabled) {
  addPinMode = enabled;
  pinBanner.classList.toggle("hidden", !enabled);
  map.getCanvas().style.cursor = enabled ? "crosshair" : "";
}

document.getElementById("addPinBtn").addEventListener("click", () => setAddPinMode(!addPinMode));
document.getElementById("cancelPinBtn").addEventListener("click", () => setAddPinMode(false));

map.on("click", (e) => {
  if (!addPinMode) return;
  pendingCoords = [Number(e.lngLat.lat.toFixed(5)), Number(e.lngLat.lng.toFixed(5))];
  coordsPreview.textContent = `Lat: ${pendingCoords[0]}, Lng: ${pendingCoords[1]}`;
  setAddPinMode(false);
  pinModal.classList.remove("hidden");
});

document.getElementById("closeModalBtn").addEventListener("click", () => {
  pinModal.classList.add("hidden");
  pinForm.reset();
});

pinForm.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!pendingCoords) return;

  const newPlace = {
    name: document.getElementById("pinName").value.trim(),
    category: document.getElementById("pinCategory").value,
    coords: pendingCoords,
    zoom: 17,
    desc: document.getElementById("pinDesc").value.trim(),
    image: document.getElementById("pinImage").value.trim()
  };

  const saved = loadCustomPlaces();
  saved.push(newPlace);
  saveCustomPlaces(saved);

  allPlaces = [...defaultPlaces, ...saved];
  pinModal.classList.add("hidden");
  pinForm.reset();
  renderMarkers();

  map.flyTo({ center: [newPlace.coords[1], newPlace.coords[0]], zoom: 17, pitch: 60, duration: 1200 });
});
