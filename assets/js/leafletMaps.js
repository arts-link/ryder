import * as L from 'leaflet'

const themeConfig = JSON.parse(document.getElementById('theme-config').innerHTML)

function initLeafletMaps() {
  document.querySelectorAll('[data-leaflet-map]').forEach(function(el) {
    if (el._leaflet_id) return;
    var lat = parseFloat(el.dataset.lat);
    var lon = parseFloat(el.dataset.lon);
    var zoom = parseInt(el.dataset.zoom, 10);
    var map = L.map(el, { scrollWheelZoom: false }).setView([lat, lon], zoom);
    el.addEventListener('click', function() { map.scrollWheelZoom.enable(); });
    el.addEventListener('mouseleave', function() { map.scrollWheelZoom.disable(); });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
    var mLat = el.dataset.markerLat;
    var mLon = el.dataset.markerLon;
    if (mLat && mLon) {
      L.marker([parseFloat(mLat), parseFloat(mLon)]).addTo(map)
        .bindPopup(el.dataset.markerPopup || '');
    }
  });
}

// Make Leaflet accessible globally
window.L = L;

// Fix default marker icons broken by esbuild bundling.
// _getIconUrl auto-detects URLs at runtime but fails when bundled;
// deleting it forces Leaflet to use the explicit mergeOptions values.
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconUrl: themeConfig.leafletMarkerIconUrl || '/images/leaflet/marker-icon.png',
  iconRetinaUrl: themeConfig.leafletMarkerIconRetinaUrl || '/images/leaflet/marker-icon-2x.png',
  shadowUrl: themeConfig.leafletMarkerShadowUrl || '/images/leaflet/marker-shadow.png',
});
// Initialize all maps on the page
initLeafletMaps();
// Notify any external scripts that Leaflet is ready
window.dispatchEvent(new CustomEvent('leaflet-loaded'));
