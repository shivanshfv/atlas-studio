/* Central state + pub-sub. */
export const state = {
  datasets: [],          // { id, name, source, geojson, inferred, style, visible, layer }
  map: null,
  basemap: "darkmatter",
  countries: null,       // world-countries.geojson FeatureCollection (lazy)
  selectedId: null,
};

const subs = new Set();
export function subscribe(fn) { subs.add(fn); return () => subs.delete(fn); }
export function emit() { subs.forEach((fn) => fn(state)); }

let _id = 0;
export function nextId() { return `d${++_id}`; }
