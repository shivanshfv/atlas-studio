# Data Sources

Atlas Studio is a tool, not a dataset. The data you bring to it is your responsibility. But it ships with one foundational dataset (country boundaries) and several sample datasets so it works out of the box.

## Foundational: world country boundaries

**File:** `data/world-countries.geojson`
**Source:** [Natural Earth 110m Admin 0 — Countries](https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-0-countries/)
**License:** Public domain
**Modifications:** Property fields were stripped from ~60 raw fields down to the 8 Atlas Studio actually uses (name, name_long, iso_a2, iso_a3, continent, region_un, subregion, pop_est). Geometries are unchanged.
**Used for:** Country join when the user loads a CSV with a country column. The boundary geometry comes from this file; the user's value column drives the color.

If you need higher-resolution boundaries (50m or 10m), swap in the corresponding Natural Earth file. The schema (which properties Atlas Studio looks at) is documented in `js/geocoder.js`.

## Sample: world-population.csv

**Source:** World Bank 2023 population estimates and IMF 2023 GDP estimates (compiled from public datasets).
**Coverage:** 192 countries, indexed by ISO3 code.
**Caveats:** Numbers are approximate and may be one year out of date for some countries. Use as a demo, not as a citation. For authoritative current data: [World Bank Open Data](https://data.worldbank.org/).

## Sample: earthquakes.csv

**Source:** Curated from [USGS Earthquake Catalog](https://earthquake.usgs.gov/earthquakes/search/) public records and Wikipedia summaries of significant earthquakes.
**Coverage:** ~50 significant earthquakes (M5.5+) from 2004 to 2025. Deliberately includes major historical events alongside recent ones.
**Caveats:** Death tolls and depths reflect figures available at time of compilation. For real-time data, the USGS publishes [live GeoJSON feeds](https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php) you can drop directly into Atlas Studio.

## Sample: subsea-cables / rail / ports / pipelines / power-grids

**Source:** Curated from operator disclosures, TeleGeography (cables), World Shipping Council (ports), Global Energy Monitor (pipelines), ENTSO-E / NERC / State Grid Corp. (power), and public references.
**Coverage:** Strategically significant assets only, not exhaustive. Designed to be illustrative.
**Caveats — important:** These are an illustrative subset compiled from public references, not a verified production dataset. Routes for lines are simplified (5–10 vertex polylines). Coordinates for endpoints are accurate within ~1 km. Capacity, length, and commissioning figures are directionally correct but specific numbers may be off by ±10–20%. **Use these as demonstration samples, not as a reference source.** For authoritative datasets:
- Ports → [World Port Index](https://msi.nga.mil/Publications/WPI) (NGA, public domain)
- Rail → OSM `railway=*` via Overpass; Natural Earth 10m railroads (public domain)
- Pipelines → [Global Energy Monitor](https://globalenergymonitor.org/) (CC BY 4.0)
- Power → [OpenInfraMap](https://openinframap.org/) (ODbL)
- Subsea cables → TeleGeography's commercial map is the gold standard; OSM has partial coverage

## Bringing your own data

Atlas Studio doesn't impose a license on what you load. Your data is yours. It's parsed and rendered entirely in-browser — nothing is uploaded.

If you publish a screenshot of someone else's licensed data, the licensing of that data still applies. Atlas Studio is the tool; the licensing follows the data.
