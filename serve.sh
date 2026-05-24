#!/usr/bin/env bash
# Local dev server. Browsers refuse to fetch() local GeoJSON over file://,
# so we serve the directory over HTTP.

set -e
PORT="${PORT:-8000}"
cd "$(dirname "$0")"

echo "Serving Public Infrastructure Atlas on http://localhost:${PORT}"
echo "Press Ctrl+C to stop."

if command -v python3 >/dev/null 2>&1; then
  exec python3 -m http.server "$PORT"
elif command -v python >/dev/null 2>&1; then
  exec python -m SimpleHTTPServer "$PORT"
else
  echo "No python found. Install Python 3 or run any static file server here."
  exit 1
fi
