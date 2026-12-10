# Signal Scout

**Find the signal. Map the gaps.** Signal Scout is a privacy-first mapping prototype for exploring where Wi-Fi and mobile signal are strong, patchy, or missing.

## Live demo

Enable GitHub Pages in the repository settings (Settings → Pages → Deploy from a branch → `main` / root). The site uses Leaflet and OpenStreetMap tiles, so it needs an internet connection.

## Explore the demo

1. The map opens with **simulated sample pins** so you can explore immediately. They are examples, not real signal readings.
2. Toggle **Signal field** to show an interpolated estimate between nearby readings. Pin strength is weighted by distance, and shading fades where readings are farther away.
3. Toggle **Hide samples** to clear the example points.
4. Tap the map to record your own Wi-Fi or mobile reading. Browser location is optional.
5. Filter by network type to compare readings.

## What makes it interesting

- A simple inverse-distance-weighted signal estimate turns sparse readings into an interpretable coverage surface.
- Sample data is clearly marked so a demo never masquerades as real community measurements.
- Personal reports stay in browser storage. There are no accounts or uploads; your location and reports stay in this browser.
- Static HTML, CSS, and JavaScript keep the prototype easy to inspect and host.

## Current limits

Reports are saved only in the current browser; people cannot see one another's submissions yet. The signal field is an estimate, not a physical propagation model or a replacement for measurements. Browser location requires permission and a secure context (GitHub Pages uses HTTPS). Read the [OpenStreetMap tile usage policy](https://operations.osmfoundation.org/policies/tiles/) before scaling traffic.

## Next steps

- Add opt-in shared reports with approximate locations and automatic expiry.
- Compare coverage by time of day and signal type.
- Find connected routes that avoid reported dead zones.
- Explore device-assisted readings with clear consent and support for different phones.

## Stack

Vanilla HTML, CSS, and JavaScript; [Leaflet](https://leafletjs.com/) for maps; OpenStreetMap tiles. No build step or account required.


