#!/usr/bin/env bash
# REPO WAVE48_ARCHIVE EXACT_WAVE48_PALM_GATE_GRAPH ASSET_ROOT
set -euo pipefail
here="$(cd "$(dirname "$0")"&&pwd)"
tmp="$(mktemp -d)";trap 'rm -rf "$tmp"' EXIT
cp "$here/"{oracle.mjs,overlay.py,Checks.swift,compile.py} "$tmp/"
node "$tmp/oracle.mjs" "$1" "$2" "$tmp/oracle.json"
echo "6ec805e607b0fdc7afb5711dbf771629028e320f77e84f7104052159e5ecc91b  $tmp/oracle.json" | sha256sum --check
python3 -B "$tmp/overlay.py" "$3" "$tmp/CityStreetResponse.swift"
python3 -B "$tmp/compile.py" "$3" "$tmp/compiled"
"$tmp/compiled/check" "$4" "$tmp/oracle.json"
