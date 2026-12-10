const STORAGE_KEY = "signal-scout-reports-v1";
const map = L.map("map", { zoomControl: false }).setView([51.505, -0.09], 13);
L.control.zoom({ position: "bottomright" }).addTo(map);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors'
}).addTo(map);

const list = document.querySelector("#report-list");
const reportDialog = document.querySelector("#report-dialog");
const form = document.querySelector("#report-form");
const strength = document.querySelector("#strength");
const strengthLabel = document.querySelector("#strength-label");
let reports = readReports();
let activeFilter = "all";
let pendingPoint = null;
let markers = [];
let toastTimer;

function readReports() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved.filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lng)) : [];
  } catch { return []; }
}
function persist() { localStorage.setItem(STORAGE_KEY, JSON.stringify(reports)); }
function quality(value) { return value >= 4 ? "Strong" : value >= 2 ? "Patchy" : "Weak / none"; }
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
  const visible = reports.filter((r) => activeFilter === "all" || r.network === activeFilter).sort((a, b) => b.createdAt - a.createdAt);
  visible.forEach((report) => {
    const marker = L.marker([report.lat, report.lng], { icon: pinIcon(report.strength) }).addTo(map);
    const note = report.note ? `<div class="popup-sub">${escapeHTML(report.note)}</div>` : "";
    marker.bindPopup(`<div class="popup-title">${escapeHTML(report.network)} · ${quality(report.strength)}</div><div class="popup-sub">${ageLabel(report.createdAt)} · ${report.strength}/5</div>${note}`);
    markers.push(marker);
  });
  list.innerHTML = visible.length ? visible.map((r) => `<article class="report-item"><div class="report-icon">${r.network === "Wi-Fi" ? "⌁" : "▥"}</div><div><div class="report-meta">${escapeHTML(r.network)} · ${quality(r.strength)}</div><div class="report-sub">${r.note ? escapeHTML(r.note) + " · " : ""}${ageLabel(r.createdAt)}</div></div><div class="strength-dots" aria-label="${r.strength} out of 5"><i class="${r.strength > 0 ? "on" : ""}"></i><i class="${r.strength > 1 ? "on" : ""}"></i><i class="${r.strength > 2 ? "on" : ""}"></i><i class="${r.strength > 3 ? "on" : ""}"></i><i class="${r.strength > 4 ? "on" : ""}"></i></div></article>`).join("") : `<div class="empty-state"><div class="empty-symbol">⌖</div>${reports.length ? "No reports for this filter yet." : "No readings here yet.<br>Be the first to map a signal."}</div>`;
  document.querySelector("#report-count").textContent = String(reports.length).padStart(2, "0");
  document.querySelector("#count-all").textContent = reports.length;
  document.querySelector("#count-wifi").textContent = reports.filter((r) => r.network === "Wi-Fi").length;
  document.querySelector("#count-mobile").textContent = reports.filter((r) => r.network === "Mobile").length;
  document.querySelector("#clear-button").hidden = reports.length === 0;
  document.querySelector("#map-status").textContent = reports.length ? `${reports.length} LOCAL ${reports.length === 1 ? "REPORT" : "REPORTS"}` : "MAP READY";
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
document.querySelector("#locate-button").addEventListener("click", () => {
  if (!navigator.geolocation) { showToast("Location isn't available in this browser"); return; }
  document.querySelector("#map-status").textContent = "FINDING YOU…";
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    map.flyTo([coords.latitude, coords.longitude], 16, { duration: 1 });
    document.querySelector("#map-status").textContent = "LOCATION FOUND";
    showToast("Tap the map to log a reading");
  }, () => { document.querySelector("#map-status").textContent = "MAP READY"; showToast("Location permission wasn't granted"); }, { enableHighAccuracy: true, timeout: 10000 });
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
render();

