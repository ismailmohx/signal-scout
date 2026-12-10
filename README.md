# Signal Scout

**Find the signal. Map the gaps.** Signal Scout is a small community mapping project for recording where Wi-Fi and mobile signal are strong, patchy, or missing.

## Try it

Open `index.html` in a browser, or publish this repository with GitHub Pages (Settings → Pages → deploy from the `main` branch, root folder). The map tiles and Leaflet library load from the internet.

1. Select **Find my location** (optional; the browser asks for permission), or pan to an area yourself.
2. Tap the map to place a pin.
3. Choose Wi-Fi or mobile, rate the signal, and save a short note if useful.
4. Use the filters to compare network types.

## What makes it useful

- Quick, human-readable signal reports tied to a place.
- Separate Wi-Fi and mobile readings, with report age visible so old readings are easy to spot.
- Privacy-first prototype: reports stay in browser storage and are never uploaded.
- Works as a static site, so it can be hosted free on GitHub Pages.

## Current limits

This first version stores reports only in the current browser. Other people cannot see them yet. Browser location requires permission and a secure context (GitHub Pages uses HTTPS). The base map comes from OpenStreetMap; see its [tile usage policy](https://operations.osmfoundation.org/policies/tiles/) before scaling traffic.

## Ideas for the next version

- Opt-in shared reports with approximate locations and automatic expiry.
- A time slider to see how signal changes through the day.
- A connected-route finder that avoids reported dead zones.
- Device-assisted readings, with clear consent and support for different phones.

## Stack

Vanilla HTML, CSS, and JavaScript; [Leaflet](https://leafletjs.com/) for maps; OpenStreetMap tiles. No build step or account required.

