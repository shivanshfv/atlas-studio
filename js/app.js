/* Atlas Studio — entry point. */
import { state } from "./state.js";
import { initUI } from "./ui.js";

const BASEMAPS = {
  positron: {
    url: "https://{s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}{r}.png",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
  },
  darkmatter: {
    url: "https://{s}.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}{r}.png",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
  },
  osm: {
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> contributors',
  },
  "esri-terrain": {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Terrain_Base/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles &copy; Esri",
  },
};

let basemapLayer = null;

function setBasemap(key) {
  if (basemapLayer) state.map.removeLayer(basemapLayer);
  const cfg = BASEMAPS[key] || BASEMAPS.darkmatter;
  basemapLayer = L.tileLayer(cfg.url, { attribution: cfg.attribution, subdomains: "abcd", maxZoom: 19 }).addTo(state.map);
  state.basemap = key;
}

function initMap() {
  state.map = L.map("map", {
    center: [25, 15],
    zoom: 3,
    minZoom: 2,
    maxZoom: 18,
    worldCopyJump: true,
    zoomControl: true,
  });
  setBasemap("darkmatter");
}

window.AtlasStudio = { setBasemap };

function main() {
  initMap();
  initUI();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", main);
} else {
  main();
}
