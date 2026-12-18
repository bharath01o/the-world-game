const STORAGE_KEY = "real_earth_explorer_custom_places";
const DEFAULT_VIEW = { center: [12.9716, 77.5946], zoom: 6 };

// 1. Initialize Map
const map = L.map("map", { zoomControl: false }).setView(DEFAULT_VIEW.center, DEFAULT_VIEW.zoom);
L.control.zoom({ position: "bottomright" }).addTo(map);

// 2. Real Map Layers (Free, no API key required)
const baseLayers = {
  satellite: L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    { maxZoom: 18, attribution: "Tiles &copy; Esri" }
  ),
  terrain: L.tileLayer(
    "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    { maxZoom: 17, attribution: "&copy; OpenTopoMap" }
  ),
  street: L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    { maxZoom: 19, attribution: "&copy; OpenStreetMap" }
  )
};

let currentBaseLayer = baseLayers.satellite.addTo(map);

// 3. Default Real Places Dataset
const defaultPlaces = [
  {
    name: "Vidhana Soudha",
    category: "building",
    coords: [12.9797, 77.5909],
    zoom: 17,
    desc: "Iconic Neo-Dravidian granite legislative building surrounded by Cubbon Park greenery.",
    image: "https://images.unsplash.com/photo-1596176530529-78163a4f7af2?auto=format&fit=crop&w=600&q=80",
    custom: false
  },
  {
    name: "Mysore Palace",
    category: "building",
    coords: [12.3052, 76.6552],
    zoom: 17,
    desc: "Historic Indo-Saracenic royal residence with ornate domes, courtyards, and gardens.",
    image: "https://images.unsplash.com/photo-1600100397608-e8a0f9d4a6f4?auto=format&fit=crop&w=600&q=80",
    custom: false
  },
  {
    name: "Nandi Hills",
    category: "nature",
    coords: [13.3702, 77.6835],
    zoom: 14,
    desc: "Ancient hill fortress famous for misty sunrise peaks, winding roads, and forested slopes.",
    image: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=600&q=80",
    custom: false
  },
  {
    name: "Jog Falls",
    category: "nature",
    coords: [14.2294, 74.8124],
    zoom: 15,
    desc: "One of India's tallest plunge waterfalls flowing through lush Western Ghats forest.",
    image: "https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=600&q=80",
    custom: false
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

const markersLayer = L.layerGroup().addTo(map);
const placeListEl = document.getElementById("placeList");
const placeCountEl = document.getElementById("placeCount");
const searchInput = document.getElementById("searchInput");
const pinBanner = document.getElementById("pinBanner");
const pinModal = document.getElementById("pinModal");
const coordsPreview = document.getElementById("coordsPreview");
const pinForm = document.getElementById("pinForm");

// Escape HTML for safe rendering of user-added pins
function escapeHTML(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function renderPlaces() {
  markersLayer.clearLayers();
  placeListEl.innerHTML = "";

  const filtered = allPlaces.filter((p) => {
    const matchesCategory = activeFilter === "all" || p.category === activeFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.desc.toLowerCase().includes(q);
    return matchesCategory && matchesSearch;
  });

  placeCountEl.textContent = `${filtered.length} ${filtered.length === 1 ? "place" : "places"}`;

  filtered.forEach((place) => {
    const [lat, lng] = place.coords;
    const mapsUrl = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}`;
    const fallbackImg =
      "https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=600&q=80";

    const marker = L.marker([lat, lng]).addTo(markersLayer);
    marker.bindPopup(`
      <img class="popup-img" src="${escapeHTML(place.image || fallbackImg)}" alt="${escapeHTML(place.name)}" onerror="this.src='${fallbackImg}'" />
      <div class="popup-body">
        <h3>${escapeHTML(place.name)}</h3>
        <p>${escapeHTML(place.desc)}</p>
        <a class="popup-link" href="${mapsUrl}" target="_blank" rel="noopener noreferrer">Open Street View</a>
      </div>
    `);

    const card = document.createElement("div");
    card.className = "place-card";
    card.innerHTML = `
      <div class="place-card-top">
        <span class="badge ${place.category}">${place.category}</span>
        ${place.custom ? '<span class="custom-tag">Custom</span>' : ""}
      </div>
      <h3>${escapeHTML(place.name)}</h3>
      <p>${escapeHTML(place.desc)}</p>
    `;

    card.addEventListener("click", () => {
      map.flyTo([lat, lng], place.zoom || 15, { duration: 1.5 });
      setTimeout(() => marker.openPopup(), 1550);
    });

    placeListEl.appendChild(card);
  });
}

// Category Filter Buttons
document.querySelectorAll("#categoryFilters .btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#categoryFilters .btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    activeFilter = btn.dataset.filter;
    renderPlaces();
  });
});

// Search Input
searchInput.addEventListener("input", (e) => {
  searchQuery = e.target.value;
  renderPlaces();
});

// Map Layer Switcher
document.querySelectorAll("#layerSwitch .layer-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#layerSwitch .layer-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");

    map.removeLayer(currentBaseLayer);
    currentBaseLayer = baseLayers[btn.dataset.layer].addTo(map);
  });
});

// Reset View
document.getElementById("resetViewBtn").addEventListener("click", () => {
  map.flyTo(DEFAULT_VIEW.center, DEFAULT_VIEW.zoom, { duration: 1.2 });
});

// Add Custom Pin Mode
function setAddPinMode(enabled) {
  addPinMode = enabled;
  pinBanner.classList.toggle("hidden", !enabled);
  map.getContainer().style.cursor = enabled ? "crosshair" : "";
}

document.getElementById("addPinBtn").addEventListener("click", () => {
  setAddPinMode(!addPinMode);
});

document.getElementById("cancelPinBtn").addEventListener("click", () => {
  setAddPinMode(false);
});

map.on("click", (e) => {
  if (!addPinMode) return;
  pendingCoords = [Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5))];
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
    zoom: 16,
    desc: document.getElementById("pinDesc").value.trim(),
    image: document.getElementById("pinImage").value.trim(),
    custom: true
  };

  const saved = loadCustomPlaces();
  saved.push(newPlace);
  saveCustomPlaces(saved);

  allPlaces = [...defaultPlaces, ...saved];
  pinModal.classList.add("hidden");
  pinForm.reset();
  renderPlaces();

  map.flyTo(newPlace.coords, newPlace.zoom, { duration: 1.2 });
});

// Clear Custom Pins
document.getElementById("clearCustomBtn").addEventListener("click", () => {
  if (!loadCustomPlaces().length) return;
  localStorage.removeItem(STORAGE_KEY);
  allPlaces = [...defaultPlaces];
  renderPlaces();
});

// Initial Render
renderPlaces();
