/* Render a dataset to a Leaflet layer based on its inferred mode + style. */

import { RAMPS, SCHEME_KIND, classify, colorFor, categoricalColor, sizeFor } from "./styles.js";

export function buildLayer(ds) {
  if (ds.layer) {
    ds.layer.remove?.();
    ds.layer = null;
  }

  const mode = ds.inferred.mode;
  if (mode === "points") return buildPointsLayer(ds);
  if (mode === "lines") return buildLinesLayer(ds);
  if (mode === "polygons") return buildPolygonsLayer(ds);
  if (mode === "choropleth") return buildChoroplethLayer(ds);
  return buildGenericLayer(ds);
}

function popupHtml(properties, datasetName) {
  const skip = new Set(["_matched"]);
  const entries = Object.entries(properties || {}).filter(([k, v]) =>
    !skip.has(k) && v !== null && v !== undefined && v !== ""
  );
  const title = properties.name || properties._matched || properties.title || properties.label || "Feature";
  const rows = entries
    .filter(([k]) => k.toLowerCase() !== "name" && k.toLowerCase() !== "title")
    .map(([k, v]) => {
      const val = typeof v === "number" ? formatNumber(v) : String(v);
      return `<div class="popup-row"><dt>${escapeHtml(k)}</dt><dd>${escapeHtml(val)}</dd></div>`;
    })
    .join("");
  return `<div class="popup">
    <p class="popup-title">${escapeHtml(String(title))}</p>
    <p class="popup-dataset">${escapeHtml(datasetName)}</p>
    <dl class="popup-list">${rows}</dl>
  </div>`;
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function formatNumber(n) {
  if (!Number.isFinite(n)) return String(n);
  if (Math.abs(n) >= 1e9) return (n / 1e9).toFixed(2) + "B";
  if (Math.abs(n) >= 1e6) return (n / 1e6).toFixed(2) + "M";
  if (Math.abs(n) >= 1e3) return n.toLocaleString();
  if (Number.isInteger(n)) return n.toString();
  return n.toFixed(3).replace(/\.?0+$/, "");
}

function getValues(features, col) {
  return features.map((f) => f.properties?.[col]).filter((v) => v !== null && v !== undefined);
}

function getRamp(style) { return RAMPS[style.colorScheme] || RAMPS.viridis; }

function buildPointsLayer(ds) {
  const { features } = ds.geojson;
  const style = ds.style;
  const ramp = getRamp(style);
  let colorMode = "single", breaks = [], catMap = new Map();
  if (style.colorBy) {
    const vals = getValues(features, style.colorBy);
    const kind = SCHEME_KIND[style.colorScheme];
    const allNumeric = vals.every((v) => typeof v === "number" && Number.isFinite(v));
    if (allNumeric && kind !== "categorical") {
      colorMode = "numeric";
      breaks = classify(vals, style.classification, style.classes).breaks;
    } else {
      colorMode = "categorical";
    }
  }
  let sizeBreaks = null;
  if (style.sizeBy) {
    const vals = getValues(features, style.sizeBy).filter((v) => typeof v === "number");
    if (vals.length) sizeBreaks = classify(vals, "linear", 5).breaks;
  }

  const points = [];
  for (const f of features) {
    const p = f.properties || {};
    const [lon, lat] = f.geometry.coordinates;
    const colorVal = style.colorBy ? p[style.colorBy] : null;
    const color = !style.colorBy ? style.color :
      colorMode === "numeric" ? colorFor(colorVal, ramp, breaks) :
      categoricalColor(colorVal, ramp, catMap);
    const radius = sizeBreaks ? sizeFor(p[style.sizeBy], sizeBreaks, style.minSize, style.maxSize) : style.minSize;
    points.push({ lat, lon, color, radius, properties: p });
  }

  let group;
  if (style.heatmap && window.L.heatLayer) {
    const heatData = points.map((pt) => [pt.lat, pt.lon, sizeBreaks ? Math.max(0.2, (pt.radius - style.minSize) / Math.max(1, style.maxSize - style.minSize)) : 0.6]);
    group = window.L.heatLayer(heatData, { radius: 25, blur: 18, maxZoom: 11 });
  } else if (style.cluster && window.L.markerClusterGroup) {
    group = window.L.markerClusterGroup({ chunkedLoading: true, showCoverageOnHover: false });
    for (const pt of points) {
      const m = L.circleMarker([pt.lat, pt.lon], {
        radius: pt.radius, color: pt.color, weight: 1.5, fillColor: pt.color, fillOpacity: style.opacity,
      });
      m.bindPopup(popupHtml(pt.properties, ds.name));
      group.addLayer(m);
    }
  } else {
    group = L.layerGroup();
    for (const pt of points) {
      const m = L.circleMarker([pt.lat, pt.lon], {
        radius: pt.radius, color: pt.color, weight: 1.5, fillColor: pt.color, fillOpacity: style.opacity,
      });
      m.bindPopup(popupHtml(pt.properties, ds.name));
      m.addTo(group);
    }
  }
  ds.layer = group;
  ds._legend = buildLegend(colorMode, breaks, ramp, catMap, style);
  return group;
}

function buildLinesLayer(ds) {
  const style = ds.style;
  const ramp = getRamp(style);
  let colorMode = "single", breaks = [], catMap = new Map();
  if (style.colorBy) {
    const vals = getValues(ds.geojson.features, style.colorBy);
    const kind = SCHEME_KIND[style.colorScheme];
    const allNumeric = vals.every((v) => typeof v === "number" && Number.isFinite(v));
    if (allNumeric && kind !== "categorical") {
      colorMode = "numeric";
      breaks = classify(vals, style.classification, style.classes).breaks;
    } else {
      colorMode = "categorical";
    }
  }

  const layer = L.geoJSON(ds.geojson, {
    style: (f) => {
      const v = style.colorBy ? f.properties?.[style.colorBy] : null;
      const color = !style.colorBy ? style.color :
        colorMode === "numeric" ? colorFor(v, ramp, breaks) :
        categoricalColor(v, ramp, catMap);
      return { color, weight: style.weight || 2.5, opacity: style.opacity };
    },
    onEachFeature: (f, lyr) => lyr.bindPopup(popupHtml(f.properties, ds.name)),
  });
  ds.layer = layer;
  ds._legend = buildLegend(colorMode, breaks, ramp, catMap, style);
  return layer;
}

function buildPolygonsLayer(ds) {
  const style = ds.style;
  const ramp = getRamp(style);
  let colorMode = "single", breaks = [], catMap = new Map();
  if (style.colorBy) {
    const vals = getValues(ds.geojson.features, style.colorBy);
    const kind = SCHEME_KIND[style.colorScheme];
    const allNumeric = vals.every((v) => typeof v === "number" && Number.isFinite(v));
    if (allNumeric && kind !== "categorical") {
      colorMode = "numeric";
      breaks = classify(vals, style.classification, style.classes).breaks;
    } else {
      colorMode = "categorical";
    }
  }
  const layer = L.geoJSON(ds.geojson, {
    style: (f) => {
      const v = style.colorBy ? f.properties?.[style.colorBy] : null;
      const fill = !style.colorBy ? style.color :
        colorMode === "numeric" ? colorFor(v, ramp, breaks) :
        categoricalColor(v, ramp, catMap);
      return { color: "#222", weight: 0.5, fillColor: fill, fillOpacity: style.opacity };
    },
    onEachFeature: (f, lyr) => lyr.bindPopup(popupHtml(f.properties, ds.name)),
  });
  ds.layer = layer;
  ds._legend = buildLegend(colorMode, breaks, ramp, catMap, style);
  return layer;
}

function buildChoroplethLayer(ds) {
  const style = ds.style;
  const valueCol = style.colorBy || ds.inferred.valueCol;
  const ramp = getRamp(style);
  const vals = valueCol ? getValues(ds.geojson.features, valueCol).filter((v) => typeof v === "number") : [];
  const { breaks } = vals.length ? classify(vals, style.classification, style.classes) : { breaks: [] };

  const layer = L.geoJSON(ds.geojson, {
    style: (f) => {
      const v = valueCol ? f.properties?.[valueCol] : null;
      const fill = (typeof v === "number" && Number.isFinite(v) && breaks.length) ? colorFor(v, ramp, breaks) : "#2a3340";
      return { color: "#0a0f14", weight: 0.5, fillColor: fill, fillOpacity: style.opacity };
    },
    onEachFeature: (f, lyr) => lyr.bindPopup(popupHtml(f.properties, ds.name)),
  });
  ds.layer = layer;
  ds._legend = buildLegend(breaks.length ? "numeric" : "single", breaks, ramp, new Map(), style, valueCol);
  return layer;
}

function buildGenericLayer(ds) {
  const layer = L.geoJSON(ds.geojson, {
    pointToLayer: (f, latlng) => L.circleMarker(latlng, { radius: 5, color: ds.style.color, fillColor: ds.style.color, fillOpacity: ds.style.opacity }),
    style: () => ({ color: ds.style.color, weight: 2, opacity: ds.style.opacity, fillOpacity: ds.style.opacity * 0.4 }),
    onEachFeature: (f, lyr) => lyr.bindPopup(popupHtml(f.properties, ds.name)),
  });
  ds.layer = layer;
  return layer;
}

function buildLegend(mode, breaks, ramp, catMap, style, label) {
  if (mode === "single") return null;
  if (mode === "numeric" && breaks.length) {
    const stops = [];
    for (let i = 0; i < breaks.length - 1; i++) {
      const mid = (breaks[i] + breaks[i + 1]) / 2;
      stops.push({ color: colorFor(mid, ramp, breaks), label: `${formatNumber(breaks[i])} – ${formatNumber(breaks[i + 1])}` });
    }
    return { mode: "numeric", stops, by: label || style.colorBy };
  }
  if (mode === "categorical" && catMap.size) {
    const stops = [...catMap.entries()].map(([label, color]) => ({ color, label }));
    return { mode: "categorical", stops, by: style.colorBy };
  }
  return null;
}
