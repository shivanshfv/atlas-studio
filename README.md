# Atlas Studio

**Drop in world data. See it on a map.**

A browser-based viewer for geographic data. Drop in a CSV with coordinates and get a point map. Drop in a CSV with country names and get a choropleth. Drop in a GeoJSON and get it rendered with style controls. Layer multiple datasets, change color schemes on the fly, and inspect features by clicking them.

No backend. No upload. No sign-up. Everything runs in your browser, your data never leaves the page.

![Atlas Studio](docs/screenshot.png)

## What it does

- **CSV with `lat` and `lon` columns** → point map. Color and size by any column.
- **CSV with a country column** (name, ISO-2, or ISO-3) → choropleth, auto-joined to world country boundaries.
- **GeoJSON / TopoJSON** → renders directly. Points, lines, and polygons all supported.
- **XLSX** → treated like CSV. The parser is lazy-loaded only when a spreadsheet is dropped.
- **Multiple datasets at once.** Each gets its own card with independent style controls.
- **Point modes:** circles, clustered, or heatmap.
- **14 color schemes** — viridis family, ColorBrewer ramps, categorical.
- **Numeric classification:** quantile, equal-interval, or linear.

## How to use it

### Bring your own data

Drop a file anywhere on the page, or use the **Paste data** button to paste a CSV or GeoJSON directly. Atlas Studio inspects the file and picks a sensible default rendering:

| If your file has… | You get |
|---|---|
| `lat` + `lon` columns (or `latitude` + `longitude`) | Point map. Each row becomes a marker. |
| A `country` column with names or ISO codes | Choropleth. Rows are joined to country boundaries. |
| GeoJSON `LineString` features | Lines, optionally colored by a property. |
| GeoJSON `Polygon` features | Filled polygons, optionally colored by a property. |
| Mixed geometry or no obvious convention | Rendered as-is with single-color styling. |

### Adjust the look

Each dataset gets a card in the sidebar with these controls:

- **Color by** — pick any column. Numeric columns get a color ramp; text columns get distinct categorical colors.
- **Color scheme** — choose from 14 ramps (sequential, diverging, or categorical).
- **Size by** *(points only)* — scale marker size by a numeric column.
- **Cluster** *(points only)* — group nearby markers when zoomed out. Useful for dense data.
- **Heatmap** *(points only)* — replace markers with a density gradient. Useful for very dense data.
- **Opacity** — slider.
- **Min/max size** *(points only)* — bound the size range.

Click any feature on the map for a popup with all its properties.

### Combine layers

Loading a second dataset doesn't replace the first — it adds to it. You can layer a population choropleth under a city-points dataset under a transit-lines GeoJSON. Each card has its own visibility toggle.

## Try a sample

Seven sample datasets are bundled so the app works out of the box:

| Sample | What it shows |
|---|---|
| World Population | Choropleth — 192 countries shaded by 2023 population. Demonstrates the country-join flow. |
| Recent Earthquakes | Points — 50 significant earthquakes 2004–2025, sized and colored by magnitude. |
| Top Container Ports | Points — top 30 ports by TEU throughput. |
| Subsea Cables | Lines — major transoceanic fiber routes. |
| Oil & Gas Pipelines | Lines — major hydrocarbon trunk lines. |
| Rail Corridors | Lines — long-distance freight + high-speed rail. |
| HVDC Power Links | Lines — major high-voltage DC interconnectors. |

See `DATA_SOURCES.md` for the provenance and caveats on every sample. The infrastructure samples (cables, pipelines, rail, power, ports) are illustrative — not authoritative — and the document points to authoritative datasets you can substitute.

## Privacy

Atlas Studio is built to be a tool you can trust with sensitive data. Concretely:

- **No upload.** File reading, parsing, joining, and rendering all happen in your browser. The files you drop in never leave your machine.
- **No accounts.** No sign-up, no auth, no cookies set by the app itself.
- **No telemetry.** Nothing is logged. There is no analytics script.
- **Network calls are minimal and visible.** The browser fetches:
  - Basemap tiles from OpenStreetMap, CartoDB, or Esri (depending on your basemap choice)
  - The bundled country boundary file (from the same origin as the app)
  - On first use, Leaflet and Papaparse from their respective CDNs
  - If and only if you drop an XLSX file, a one-time fetch of the SheetJS parser from jsDelivr

Close the tab and your data is gone. There is no database to delete from.

## Supported formats

- **CSV** (`.csv`, `.tsv`) — parsed with Papaparse, with type inference. Quoted fields, escaped delimiters, and BOMs all handled.
- **GeoJSON** (`.geojson`, `.json`) — `FeatureCollection`, `Feature`, or arrays of features.
- **TopoJSON** (`.json`, `.topojson`) — auto-converted to GeoJSON.
- **XLSX / XLS** (`.xlsx`, `.xls`) — first sheet only; parser loaded on demand.

## Running locally

```bash
git clone <repo>
cd atlas-studio
./serve.sh                  # or: python3 -m http.server 8000
```

Then open <http://localhost:8000>. Atlas Studio fetches its own data files at runtime, so opening `index.html` directly via `file://` won't work — browsers block local fetch. Any static file server is enough.

## Project layout

```
atlas-studio/
├── index.html
├── css/style.css
├── js/
│   ├── app.js              entry point, basemap switcher
│   ├── state.js            shared state + pub-sub
│   ├── parsers.js          CSV / GeoJSON / TopoJSON / XLSX → normalized layer
│   ├── geocoder.js         country name/ISO → boundary feature
│   ├── styles.js           color ramps + classification
│   ├── renderer.js         builds Leaflet layers by mode
│   ├── ui.js               sidebar, dataset cards, dropzone, modals
│   └── samples.js          sample dataset manifest
├── data/
│   ├── world-countries.geojson    Natural Earth 110m, slimmed
│   └── samples/                   bundled sample datasets
├── scripts/validate.py     GeoJSON structural validator
├── 404.html
├── vercel.json             deploy config
└── README.md · DATA_SOURCES.md · CONTRIBUTING.md · LICENSE
```

## Limitations

- Country boundaries are 110m resolution — great for world view, coarse when zoomed in close. Swap in 50m or 10m Natural Earth for higher detail.
- Very large datasets (>100K features) will tax the browser. Use **Cluster** or **Heatmap** mode for dense point data.
- PNG export is on the roadmap. For now, use your operating system's screenshot tool.
- Map projection is Web Mercator only.
- Atlas Studio is a viewer, not an editor — there is no UI to edit feature geometry or properties.

## Roadmap

- PNG / SVG export
- URL-encoded view state for sharing small datasets
- Filter UI (`column = value`, `column > value`)
- Time slider when a date column is detected
- Origin-to-destination flow lines from CSVs with two coordinate pairs
- Light theme
- Inline data table
- Per-column statistics panel

## Contributing

Issues and pull requests welcome — bug reports, new visualization modes, additional parsers, new sample datasets, accessibility improvements. See `CONTRIBUTING.md` for conventions and the PR process.

## License

MIT. See `LICENSE`. The bundled country boundaries are from [Natural Earth](https://www.naturalearthdata.com/) (public domain). Sample dataset provenance is documented in `DATA_SOURCES.md`.

## Built on

[Leaflet](https://leafletjs.com/) · [Papaparse](https://www.papaparse.com/) · [SheetJS](https://sheetjs.com/) · [TopoJSON](https://github.com/topojson/topojson-client) · [Natural Earth](https://www.naturalearthdata.com/) · [CartoDB basemaps](https://carto.com/basemaps/) · [OpenStreetMap](https://www.openstreetmap.org/)
