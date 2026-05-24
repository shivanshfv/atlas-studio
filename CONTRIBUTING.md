# Contributing to Atlas Studio

Thanks for considering a contribution. The code is intentionally small (one HTML, one CSS, eight JS modules, no build step) — easy to read, easy to extend.

## What we welcome

- **Bug fixes** — broken parsers, off-by-one in classification, popup formatting glitches
- **New visualization modes** — flow lines, time slider, 3D, etc.
- **New parsers** — KML, GPX, Shapefile (with a CDN-loadable parser)
- **Accessibility improvements** — keyboard nav, screen-reader labels, color-blind-safe defaults
- **New sample datasets** — anything public-domain or openly licensed, world-scoped
- **Performance** — Atlas Studio aims to handle ~50K features smoothly; if you can push that higher, please do
- **Documentation and tutorials** — "how to make a choropleth of X" guides

## Code conventions

- ES modules. No bundler. No transpilation. Target evergreen browsers (last 2 versions of Chrome / Firefox / Safari / Edge).
- 2-space indent, double quotes, semicolons. Match what's there.
- Keep new runtime dependencies CDN-loadable and small. If a dep is >100 KB gzipped, lazy-load it (see how XLSX is handled in `parsers.js`).
- No tracking, no analytics, no telemetry, ever.

## Adding a new parser

Parsers live in `js/parsers.js`. The contract: input → normalized object of the form

```js
{
  rawType: "csv" | "geojson" | "csv-countries" | "your-new-type",
  geojson: { type: "FeatureCollection", features: [...] },
  columns: [...],
  rows: [...],
  inferred: { mode: "points" | "lines" | "polygons" | "choropleth", ... },
  name: "human-readable name",
}
```

If your parser needs a library, lazy-load it via the same pattern as `loadXLSX()`.

## Adding a new visualization mode

Modes live in `js/renderer.js`. Add a new branch in `buildLayer(ds)`, write a `buildXxxLayer(ds)` function that returns a Leaflet layer, attach a `_legend` to the dataset for the legend renderer to pick up.

## Adding a new sample dataset

1. Drop the file in `data/samples/`.
2. Add an entry to the `SAMPLES` array in `js/samples.js` with a label, description, file path, icon (one emoji), and suggested style.
3. Update `DATA_SOURCES.md` with provenance and any caveats.
4. Add a row to the test list in `scripts/validate.py` if it's a GeoJSON.

## PR process

1. Fork → branch → commit → open PR against `main`.
2. PR title: `[area] short description` (e.g. `[parsers] add KML support`, `[ui] fix sidebar scroll on Safari`).
3. In the description: what changed, why, how you tested, browsers tested.
4. Screenshots for visible changes appreciated.

## Code of conduct

Be kind. Disagree about implementation, not about people. The bar is "is this useful to someone." If the answer is yes, the PR is welcome.
