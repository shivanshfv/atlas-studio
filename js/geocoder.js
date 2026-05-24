/* Country resolution: takes a string (ISO2, ISO3, name, common alias)
   and returns the matching feature from world-countries.geojson.
*/

import { state } from "./state.js";

const ALIASES = {
  "us": "USA", "usa": "USA", "u.s.": "USA", "u.s.a.": "USA", "united states of america": "USA",
  "uk": "GBR", "u.k.": "GBR", "britain": "GBR", "great britain": "GBR", "england": "GBR",
  "russia": "RUS", "russian federation": "RUS",
  "south korea": "KOR", "korea, south": "KOR", "republic of korea": "KOR",
  "north korea": "PRK", "korea, north": "PRK", "democratic people's republic of korea": "PRK",
  "iran": "IRN", "islamic republic of iran": "IRN",
  "vietnam": "VNM", "viet nam": "VNM",
  "venezuela": "VEN", "bolivarian republic of venezuela": "VEN",
  "bolivia": "BOL", "plurinational state of bolivia": "BOL",
  "tanzania": "TZA", "united republic of tanzania": "TZA",
  "syria": "SYR", "syrian arab republic": "SYR",
  "laos": "LAO", "lao people's democratic republic": "LAO",
  "moldova": "MDA", "republic of moldova": "MDA",
  "czechia": "CZE", "czech republic": "CZE",
  "myanmar": "MMR", "burma": "MMR",
  "ivory coast": "CIV", "cote d'ivoire": "CIV", "côte d'ivoire": "CIV",
  "cape verde": "CPV", "cabo verde": "CPV",
  "east timor": "TLS", "timor-leste": "TLS",
  "swaziland": "SWZ", "eswatini": "SWZ",
  "macedonia": "MKD", "north macedonia": "MKD",
  "the gambia": "GMB", "gambia": "GMB",
  "the bahamas": "BHS", "bahamas": "BHS",
  "drc": "COD", "dr congo": "COD", "democratic republic of the congo": "COD", "congo-kinshasa": "COD",
  "congo": "COG", "republic of the congo": "COG", "congo-brazzaville": "COG",
  "uae": "ARE", "united arab emirates": "ARE",
  "palestine": "PSE", "palestinian territory": "PSE", "state of palestine": "PSE",
  "vatican": "VAT", "holy see": "VAT",
  "taiwan": "TWN", "chinese taipei": "TWN", "republic of china": "TWN",
};

let _index = null;

export async function ensureCountriesLoaded() {
  if (state.countries) return state.countries;
  const res = await fetch("data/world-countries.geojson");
  if (!res.ok) throw new Error(`Failed to load country boundaries (HTTP ${res.status}).`);
  state.countries = await res.json();
  buildIndex(state.countries);
  return state.countries;
}

function buildIndex(fc) {
  const idx = new Map();
  for (const f of fc.features) {
    const p = f.properties || {};
    const a3 = (p.iso_a3 || "").toUpperCase();
    const a2 = (p.iso_a2 || "").toUpperCase();
    if (a3) idx.set(a3, f);
    if (a2) idx.set(a2, f);
    if (p.name) idx.set(p.name.toLowerCase(), f);
    if (p.name_long) idx.set(p.name_long.toLowerCase(), f);
  }
  _index = idx;
}

export function resolveCountry(key) {
  if (!_index) return null;
  const s = String(key).trim();
  if (!s) return null;
  const upper = s.toUpperCase();
  if (_index.has(upper)) return _index.get(upper);
  const lower = s.toLowerCase();
  if (_index.has(lower)) return _index.get(lower);
  const alias = ALIASES[lower];
  if (alias && _index.has(alias)) return _index.get(alias);
  // last resort: stripped non-letters
  const stripped = lower.replace(/[^a-z]/g, "");
  for (const [k, v] of _index) {
    if (typeof k === "string" && k.replace(/[^a-z]/g, "") === stripped) return v;
  }
  return null;
}
