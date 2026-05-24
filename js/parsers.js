/* Parsing inputs into a normalized representation.
   Output for every file:
     { rawType, rows?, geojson, columns, inferred }
   geojson is always a FeatureCollection so the renderer has one input type.
*/

import { resolveCountry, ensureCountriesLoaded } from "./geocoder.js";

const LAT_NAMES = ["lat", "latitude", "y", "lat_dd", "lat_deg"];
const LON_NAMES = ["lon", "long", "lng", "longitude", "x", "lon_dd", "lon_deg"];
const COUNTRY_NAMES = ["country", "nation", "iso", "iso2", "iso3", "iso_a2", "iso_a3", "code", "country_code", "alpha3", "alpha2"];

export async function parseInput({ text, file, name }) {
  if (file && /\.(xlsx|xls)$/i.test(file.name)) {
    await loadXLSX();
    return parseXLSX(file, name || file.name);
  }
  if (!text && file) text = await file.text();
  const trimmed = text.trim();
  if (!trimmed) throw new Error("Empty input.");
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    return parseJSON(JSON.parse(trimmed), name);
  }
  return parseCSV(text, name);
}

function parseCSV(text, name) {
  const parsed = Papa.parse(text.trim(), { header: true, skipEmptyLines: true, dynamicTyping: true });
  if (parsed.errors.length) {
    const fatal = parsed.errors.find((e) => e.type === "Delimiter" || e.type === "Quotes");
    if (fatal) throw new Error(`CSV parse error: ${fatal.message}`);
  }
  const rows = parsed.data;
  if (!rows.length) throw new Error("CSV has no rows.");
  const columns = parsed.meta.fields || Object.keys(rows[0] || {});
  return finalizeCSV(rows, columns, name);
}

async function parseXLSX(file, name) {
  const buf = await file.arrayBuffer();
  const wb = window.XLSX.read(buf, { type: "array" });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = window.XLSX.utils.sheet_to_json(sheet, { defval: null });
  if (!rows.length) throw new Error("Spreadsheet has no rows.");
  const columns = Object.keys(rows[0]);
  return finalizeCSV(rows, columns, name);
}

function finalizeCSV(rows, columns, name) {
  const lower = columns.map((c) => c.toLowerCase());
  const findCol = (candidates) => {
    for (const c of candidates) {
      const i = lower.indexOf(c);
      if (i >= 0) return columns[i];
    }
    return null;
  };
  const latCol = findCol(LAT_NAMES);
  const lonCol = findCol(LON_NAMES);
  const countryCol = findCol(COUNTRY_NAMES);

  if (latCol && lonCol) {
    const features = rows
      .map((r) => {
        const lat = parseFloat(r[latCol]);
        const lon = parseFloat(r[lonCol]);
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
        if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
        return {
          type: "Feature",
          geometry: { type: "Point", coordinates: [lon, lat] },
          properties: { ...r },
        };
      })
      .filter(Boolean);
    return {
      rawType: "csv",
      geojson: { type: "FeatureCollection", features },
      columns,
      rows,
      inferred: {
        mode: "points",
        latCol, lonCol,
        valueCol: guessValueColumn(columns, rows, [latCol, lonCol]),
      },
      name,
    };
  }

  if (countryCol) {
    return {
      rawType: "csv-countries",
      geojson: { type: "FeatureCollection", features: [] },  // populated after country join
      columns,
      rows,
      inferred: {
        mode: "choropleth",
        countryCol,
        valueCol: guessValueColumn(columns, rows, [countryCol]),
      },
      name,
    };
  }

  throw new Error(
    "CSV has no recognizable location column. Need either lat+lon (e.g. 'latitude', 'longitude') or a country column ('country', 'iso3')."
  );
}

function guessValueColumn(columns, rows, exclude) {
  const skip = new Set((exclude || []).filter(Boolean));
  let best = null, bestScore = 0;
  for (const c of columns) {
    if (skip.has(c)) continue;
    let n = 0;
    for (let i = 0; i < Math.min(50, rows.length); i++) {
      if (typeof rows[i][c] === "number" && Number.isFinite(rows[i][c])) n++;
    }
    if (n > bestScore) { bestScore = n; best = c; }
  }
  return bestScore >= 3 ? best : null;
}

function parseJSON(obj, name) {
  if (obj.type === "Topology") {
    if (!window.topojson) throw new Error("TopoJSON parser not loaded.");
    const objs = Object.keys(obj.objects);
    const features = window.topojson.feature(obj, obj.objects[objs[0]]);
    return finalizeGeoJSON(features.type === "FeatureCollection" ? features : { type: "FeatureCollection", features: [features] }, name);
  }
  if (obj.type === "FeatureCollection") return finalizeGeoJSON(obj, name);
  if (obj.type === "Feature") return finalizeGeoJSON({ type: "FeatureCollection", features: [obj] }, name);
  if (Array.isArray(obj)) {
    return finalizeGeoJSON({ type: "FeatureCollection", features: obj.filter((f) => f && f.type === "Feature") }, name);
  }
  throw new Error("JSON is not a GeoJSON FeatureCollection, Feature, or TopoJSON Topology.");
}

function finalizeGeoJSON(fc, name) {
  if (!fc.features?.length) throw new Error("GeoJSON has no features.");
  const propKeys = new Set();
  let mode = "mixed";
  const types = new Set();
  for (const f of fc.features) {
    types.add(f.geometry?.type);
    Object.keys(f.properties || {}).forEach((k) => propKeys.add(k));
  }
  if (types.size === 1) {
    const t = [...types][0];
    if (t === "Point" || t === "MultiPoint") mode = "points";
    else if (t === "LineString" || t === "MultiLineString") mode = "lines";
    else if (t === "Polygon" || t === "MultiPolygon") mode = "polygons";
  }
  const columns = [...propKeys];
  const rows = fc.features.map((f) => ({ ...(f.properties || {}) }));
  return {
    rawType: "geojson",
    geojson: fc,
    columns,
    rows,
    inferred: { mode, valueCol: guessValueColumn(columns, rows, []) },
    name,
  };
}

export async function joinCountries(dataset) {
  await ensureCountriesLoaded();
  const { rows, inferred } = dataset;
  const features = [];
  let matched = 0, unmatched = [];
  for (const row of rows) {
    const key = row[inferred.countryCol];
    if (key === null || key === undefined || key === "") continue;
    const feat = resolveCountry(key);
    if (feat) {
      matched++;
      features.push({
        type: "Feature",
        geometry: feat.geometry,
        properties: { ...feat.properties, ...row, _matched: feat.properties.name },
      });
    } else {
      unmatched.push(String(key));
    }
  }
  dataset.geojson = { type: "FeatureCollection", features };
  dataset.joinStats = { matched, unmatched: unmatched.slice(0, 20), totalUnmatched: unmatched.length };
  return dataset;
}

let _xlsxLoading = null;
function loadXLSX() {
  if (window.XLSX) return Promise.resolve();
  if (_xlsxLoading) return _xlsxLoading;
  _xlsxLoading = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Failed to load XLSX parser."));
    document.head.appendChild(s);
  });
  return _xlsxLoading;
}
