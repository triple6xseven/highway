#!/bin/bash
set -euo pipefail
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
d="$here/.."; world="$d/../../world"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT HUP INT TERM
export PYTHONDONTWRITEBYTECODE=1
# Producer requires the actual pinned Linux x64 Node/V8 configuration.
python3 "$d/prepare_advanced_city_assets.py" prepare "$tmp/CityPracticeAdvancedAssetsV1"
python3 "$d/prepare_advanced_city_assets.py" verify "$tmp/CityPracticeAdvancedAssetsV1"
python3 "$here/test_advanced_package.py" "$tmp/CityPracticeAdvancedAssetsV1"
"${SWIFTC:-swiftc}" -O -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules" \
  "$world/CityTileArchive.swift" "$world/vehicle-traffic-qualification/CityTrafficRegistry.swift" \
  "$d/CityPracticeAdvancedResourcesV1.swift" "$here/CityPracticeAdvancedResourceChecks.swift" -o "$tmp/checks"
"$tmp/checks" "$tmp/CityPracticeAdvancedAssetsV1" "$world/fixtures/HeliosOrbitalTiles.json"
