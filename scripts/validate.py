#!/usr/bin/env python3
"""Validate GeoJSON files in data/ and data/samples/."""
from __future__ import annotations

import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
TARGETS = [ROOT / "data" / "world-countries.geojson", *sorted((ROOT / "data" / "samples").glob("*.geojson"))]


def validate_file(path: pathlib.Path) -> list[str]:
    errors: list[str] = []
    try:
        data = json.loads(path.read_text())
    except json.JSONDecodeError as e:
        return [f"{path.relative_to(ROOT)}: invalid JSON — {e}"]

    if data.get("type") != "FeatureCollection":
        errors.append(f"{path.relative_to(ROOT)}: not a FeatureCollection")
        return errors

    features = data.get("features", [])
    if not features:
        errors.append(f"{path.relative_to(ROOT)}: zero features")

    for i, feat in enumerate(features):
        prefix = f"{path.relative_to(ROOT)}[{i}]"
        if "geometry" not in feat:
            errors.append(f"{prefix}: missing geometry")
            continue
        if "properties" not in feat:
            errors.append(f"{prefix}: missing properties")
            continue
        geom = feat["geometry"]
        if geom["type"] not in {"Point", "LineString", "MultiLineString", "Polygon", "MultiPolygon"}:
            errors.append(f"{prefix}: unsupported geometry type {geom['type']!r}")
        coords = geom.get("coordinates", [])
        if not coords:
            errors.append(f"{prefix}: empty coordinates")
    return errors


def main() -> int:
    all_errors: list[str] = []
    for path in TARGETS:
        if not path.exists():
            print(f"⚠ missing: {path.relative_to(ROOT)}")
            continue
        errs = validate_file(path)
        if errs:
            all_errors.extend(errs)
            for e in errs:
                print(f"❌ {e}")
        else:
            count = len(json.loads(path.read_text())["features"])
            print(f"✅ {path.relative_to(ROOT)}: {count} features")
    return 1 if all_errors else 0


if __name__ == "__main__":
    sys.exit(main())
