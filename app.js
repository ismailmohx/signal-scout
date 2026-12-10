const STORAGE_KEY = "signal-scout-reports-v1";
const demoReports = [
  [-0.091, 51.5042, "Wi-Fi", 5, "Open square", 5],
  [-0.080, 51.5068, "Mobile", 4, "Busy street", 18],
  [-0.102, 51.5007, "Wi-Fi", 1, "Indoor dead spot", 28],
  [-0.101, 51.5092, "Mobile", 3, "Patchy indoors", 42],
  [-0.085, 51.5120, "Wi-Fi", 2, "Drops near the corner", 55],
  [-0.084, 51.4982, "Mobile", 0, "No signal in the passage", 70],
  [-0.067, 51.5070, "Wi-Fi", 4, "Reliable by the entrance", 88],
  [-0.076, 51.5010, "Mobile", 5, "Strong outdoors", 110],
].map(([lng, lat, network, strength, note, minutesAgo], index) => ({
  id: `sample-${index}`,
  lat,
  lng,
  network,
  strength,
  note,
  createdAt: Date.now() - minutesAgo * 60_000,
  demo: true,
}));

const map = L.map("map", { zoomControl: false }).setView([51.505, -0.09], 14);
L.control.zoom({ position: "bottomright" }).addTo(map);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
}).addTo(map);

const list = document.querySelector("#report-list");
const reportDialog = document.querySelector("#report-dialog");
const form = document.querySelector("#report-form");
const strength = document.querySelector("#strength");
const strengthLabel = document.querySelector("#strength-label");
let reports = readReports();
let activeFilter = "all";
let showDemo = true;
let showField = true;
let visibleReports = [];
let pendingPoint = null;
let markers = [];
let toastTimer;

const signalField = L.gridLayer({ tileSize: 256, opacity: 1, zIndex: 250 });
signalField.createTile = function (coords, done) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const context = canvas.getContext("2d");
  const step = 16;
  const worldOriginX = coords.x * 256;
  const worldOriginY = coords.y * 256;
  const metresPerPixel = 156543.03392 * Math.cos(map.getCenter().lat * Math.PI / 180) / (2 ** coords.z);
  const points = visibleReports.map((report) => {
    const projected = map.project([report.lat, report.lng], coords.z);
    return { x: projected.x - worldOriginX, y: projected.y - worldOriginY, strength: report.strength };
  });

  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      let weightedStrength = 0;
      let totalWeight = 0;
      let nearest = Infinity;
      let nearbyCount = 0;
      for (const point of points) {
        const dx = (x + step / 2) - point.x;
        const dy = (y + step / 2) - point.y;
        const distance = Math.hypot(dx, dy) * metresPerPixel;
        if (distance > 260) continue;
        nearest = Math.min(nearest, distance);
        nearbyCount += 1;
        const weight = 1 / (distance * distance + 900);
        weightedStrength += point.strength * weight;
        totalWeight += weight;
      }
      if (!nearbyCount || !totalWeight) continue;
      const average = weightedStrength / totalWeight;
      const colour = signalColour(average);
      const confidence = Math.exp(-nearest / 210) * Math.min(1, 0.48 + nearbyCount * 0.12);
      const alpha = 0.38 * confidence;
      context.fillStyle = `rgba(${colour},${alpha.toFixed(3)})`;
      context.fillRect(x, y, step - 1, step - 1);
    }
  }
  done(null, canvas);
  return canvas;
};

function readReports() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved.filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lng)) : [];
  } catch { return []; }
}
function persist() { localStorage.setItem(STORAGE_KEY, JSON.stringify(reports)); }
function quality(value) { return value >= 4 ? "Strong" : value >= 2 ? "Patchy" : "Weak / none"; }
function signalColour(value) {
  if (value < 2.5) {
    const ratio = value / 2.5;
    return `${Math.round(230 + (239 - 230) * ratio)},${Math.round(125 + (184 - 125) * ratio)},${Math.round(104 + (78 - 104) * ratio)}`;
  }
  const ratio = (value - 2.5) / 2.5;
  return `${Math.round(239 + (134 - 239) * ratio)},${Math.round(184 + (190 - 184) * ratio)},${Math.round(78 + (68 - 78) * ratio)}`;
}
function pinIcon(value) {
  const type = value >= 4 ? "good" : value >= 2 ? "mid" : "weak";
  return L.divIcon({ className: "", html: `<div class="signal-pin ${type}"><span></span></div>`, iconSize: [28, 28], iconAnchor: [14, 14] });
}
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
function ageLabel(time) {
  const minutes = Math.max(0, Math.floor((Date.now() - time) / 60000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}
function render() {
  markers.forEach((marker) => map.removeLayer(marker));
  markers = [];
  const data = [...(showDemo ? demoReports : []), ...reports];
  visibleReports = data
    .filter((r) => activeFilter === "all" || r.network === activeFilter)
    .sort((a, b) => b.createdAt - a.createdAt);

  visibleReports.forEach((report) => {
    const marker = L.marker([report.lat, report.lng], { icon: pinIcon(report.strength) }).addTo(map);
    const note = report.note ? `<div class="popup-sub">${escapeHTML(report.note)}</div>` : "";
    const label = report.demo ? "SIMULATED EXAMPLE · " : "YOUR READING · ";
    marker.bindPopup(`<div class="popup-title">${escapeHTML(report.network)} · ${quality(report.strength)}</div><div class="popup-sub">${label}${ageLabel(report.createdAt)} · ${report.strength}/5</div>${note}`);
    markers.push(marker);
  });

  list.innerHTML = visibleReports.length ? visibleReports.map((r) => {
    const sub = r.demo ? "SIMULATED EXAMPLE · not a real reading" : `${r.note ? `${escapeHTML(r.note)} · ` : ""}${ageLabel(r.createdAt)}`;
    return `<article class="report-item"><div class="report-icon">${r.network === "Wi-Fi" ? "⌁" : "▥"}</div><div><div class="report-meta">${escapeHTML(r.network)} · ${quality(r.strength)}</div><div class="report-sub">${sub}</div></div><div class="strength-dots" aria-label="${r.strength} out of 5"><i class="${r.strength > 0 ? "on" : ""}"></i><i class="${r.strength > 1 ? "on" : ""}"></i><i class="${r.strength > 2 ? "on" : ""}"></i><i class="${r.strength > 3 ? "on" : ""}"></i><i class="${r.strength > 4 ? "on" : ""}"></i></div></article>`;
  }).join("") : `<div class="empty-state"><div class="empty-symbol">⌖</div>${reports.length ? "No reports for this filter yet." : "No readings here yet.<br>Be the first to map a signal."}</div>`;

  const yourCount = reports.length;
  const sampleCount = showDemo ? demoReports.length : 0;
  document.querySelector("#report-count").textContent = String(visibleReports.length).padStart(2, "0");
  document.querySelector("#count-all").textContent = data.length;
  document.querySelector("#count-wifi").textContent = data.filter((r) => r.network === "Wi-Fi").length;
  document.querySelector("#count-mobile").textContent = data.filter((r) => r.network === "Mobile").length;
  document.querySelector("#clear-button").hidden = yourCount === 0;
  document.querySelector("#map-status").textContent = `${sampleCount} SAMPLE · ${yourCount} YOUR`;
  document.querySelector("#demo-button").textContent = showDemo ? "Hide samples" : "Show samples";
  document.querySelector("#demo-button").setAttribute("aria-pressed", String(showDemo));
  document.querySelector("#field-button").classList.toggle("active", showField);
  document.querySelector("#field-button").setAttribute("aria-pressed", String(showField));

  if (showField && visibleReports.length) {
    if (!map.hasLayer(signalField)) map.addLayer(signalField);
    signalField.redraw();
  } else if (map.hasLayer(signalField)) {
    map.removeLayer(signalField);
  }
}
function showToast(message) {
  const el = document.querySelector("#toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2400);
}
map.on("click", (event) => {
  pendingPoint = event.latlng;
  document.querySelector("#dialog-location").textContent = `${event.latlng.lat.toFixed(5)}, ${event.latlng.lng.toFixed(5)}`;
  document.querySelector("#form-error").textContent = "";
  form.reset();
  strengthLabel.textContent = "3 · Patchy";
  reportDialog.showModal();
});
strength.addEventListener("input", () => { strengthLabel.textContent = `${strength.value} · ${quality(Number(strength.value))}`; });
form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!pendingPoint) return;
  reports.unshift({ id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), lat: pendingPoint.lat, lng: pendingPoint.lng, network: form.elements.network.value, strength: Number(strength.value), note: document.querySelector("#note").value.trim(), createdAt: Date.now() });
  try { persist(); } catch { document.querySelector("#form-error").textContent = "Couldn't save in this browser. Check available storage."; return; }
  activeFilter = "all";
  document.querySelectorAll(".filter").forEach((button) => button.classList.toggle("active", button.dataset.filter === "all"));
  reportDialog.close();
  render();
  showToast("Reading saved on this device");
});
document.querySelector("#close-dialog").addEventListener("click", () => reportDialog.close());
document.querySelectorAll(".filter").forEach((button) => button.addEventListener("click", () => {
  activeFilter = button.dataset.filter;
  document.querySelectorAll(".filter").forEach((item) => item.classList.toggle("active", item === button));
  render();
}));
document.querySelector("#demo-button").addEventListener("click", () => { showDemo = !showDemo; render(); });
document.querySelector("#field-button").addEventListener("click", () => { showField = !showField; render(); });
document.querySelector("#locate-button").addEventListener("click", () => {
  if (!navigator.geolocation) { showToast("Location isn't available in this browser"); return; }
  document.querySelector("#map-status").textContent = "FINDING YOU…";
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    map.flyTo([coords.latitude, coords.longitude], 16, { duration: 1 });
    document.querySelector("#map-status").textContent = `${showDemo ? demoReports.length : 0} SAMPLE · ${reports.length} YOUR`;
    showToast("Tap the map to log a reading");
  }, () => { document.querySelector("#map-status").textContent = `${showDemo ? demoReports.length : 0} SAMPLE · ${reports.length} YOUR`; showToast("Location permission wasn't granted"); }, { enableHighAccuracy: true, timeout: 10000 });
});
document.querySelector("#clear-button").addEventListener("click", () => {
  if (!confirm("Delete all signal reports saved in this browser?")) return;
  reports = [];
  localStorage.removeItem(STORAGE_KEY);
  render();
  showToast("Your local reports were cleared");
});
document.querySelector("#about-button").addEventListener("click", () => document.querySelector("#about-dialog").showModal());
document.querySelector("#close-about").addEventListener("click", () => document.querySelector("#about-dialog").close());
document.querySelector("#repo-link").href = "https://github.com/ismailmohx/signal-scout";
render();

