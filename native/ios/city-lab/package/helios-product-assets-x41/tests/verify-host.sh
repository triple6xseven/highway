#!/bin/bash
set -euo pipefail
q=$(cd "$(dirname "$0")/.."&&pwd -P);lab=$(cd "$q/../.."&&pwd -P)
world="$lab/world";frame="$lab/frame";terrain="$frame/terrain"
[ "$#" = 1 ] || { echo "Provide exact compound resource-only reference root";exit 1; }
args=$(cd "$1"&&pwd -P)
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
python3 "$q/package.py" verify-app "$args"
python3 "$world/helios-archive-loader-x36/make-helios-archive-overlay.py" "$tmp/CityTileArchive.swift"
files=("$tmp/CityTileArchive.swift" "$world/traffic-only-terrain-x36/CityTrafficOnlyTerrain.swift" "$world/helios-contact-halo-x38/CityHeliosContactHalo.swift"
  "$world/vehicle-traffic-qualification/CityTrafficRegistry.swift" "$lab/package/advanced-v1/CityPracticeAdvancedResourcesV1.swift"
  "$terrain/CityTerrainPack.swift" "$terrain/metal/CityStockTerrainContract.swift" "$terrain/visual-context-selection/CityTerrainVisualSelection.swift"
  "$world/street-advert-texture/CityStreetAdvertAtlas.swift" "$world/city-buildings-visual-x34/CityBuildingsVisualPack.swift"
  "$frame/helios-facade-loader-x36/CityHeliosFacadeSupplement.swift" "$q/CityHeliosProductResourcesV1.swift" "$q/tests/HostChecks.swift")
"${SWIFTC:-swiftc}" -O -whole-module-optimization -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY "${files[@]}" -o "$tmp/check"
"$tmp/check" "$args"
