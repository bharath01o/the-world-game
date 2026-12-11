
"use strict";

/* =========================================
   DIRECT GOOGLE STREET VIEW
   Starting Location: Vidhana Soudha, Bengaluru
   No Google Maps API Key Required
========================================= */

// DEFAULT LOCATION
const START_LOCATION = {
    latitude: 12.9796,
    longitude: 77.5907
};

// CREATE GOOGLE STREET VIEW URL
function createStreetViewURL(latitude, longitude) {

    const url = new URL("https://www.google.com/maps/@");

    url.searchParams.set("api", "1");

    url.searchParams.set("map_action", "pano");

    url.searchParams.set(
        "viewpoint",
        `${latitude},${longitude}`
    );

    return url.toString();
}

// DEFAULT STREET VIEW URL
const streetViewURL = createStreetViewURL(
    START_LOCATION.latitude,
    START_LOCATION.longitude
);

// PAGE ELEMENTS
const launchLink = document.getElementById("openStreetView");
const statusText = document.getElementById("status");

// SET FALLBACK LINK
if (launchLink) {
    launchLink.href = streetViewURL;
}

// AUTOMATIC STREET VIEW REDIRECT
window.addEventListener("DOMContentLoaded", () => {

    if (statusText) {
        statusText.textContent =
            "Opening Vidhana Soudha Street View...";
    }

    // Automatically open Google Street View
    window.setTimeout(() => {

        window.location.replace(streetViewURL);

    }, 700);

});

// MANUAL STREET VIEW FUNCTION
function openStreetView(latitude, longitude) {

    const url = createStreetViewURL(
        latitude,
        longitude
    );

    window.location.href = url;
}

// OPEN DEFAULT LOCATION
function openDefaultStreetView() {

    openStreetView(
        START_LOCATION.latitude,
        START_LOCATION.longitude
    );

}

// OPTIONAL: OPEN STREET VIEW FOR ANY COORDINATES
function openCustomLocation() {

    const latitude = Number(
        prompt("Enter latitude:")
    );

    const longitude = Number(
        prompt("Enter longitude:")
    );

    if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < -90 ||
        latitude > 90 ||
        longitude < -180 ||
        longitude > 180
    ) {
        alert("Please enter valid coordinates.");
        return;
    }

    openStreetView(latitude, longitude);

}
