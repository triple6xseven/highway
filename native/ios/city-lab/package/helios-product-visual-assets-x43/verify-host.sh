#!/bin/bash
set -euo pipefail
q=$(cd "$(dirname "$0")"&&pwd -P);lab=$(cd "$q/../.."&&pwd -P)
tmp=$(mktemp -d);trap 'rm -rf -- "$tmp"' EXIT
tmp=$(cd "$tmp" && pwd -P)
python3 "$q/stage.py" check
python3 "$q/stage.py" stage "$tmp/CityHeliosVisualAssetsX43"
python3 "$q/stage.py" verify "$tmp/CityHeliosVisualAssetsX43"
"${SWIFTC:-swiftc}" -O -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules" "$lab/world/CityTileArchive.swift" "$lab/../core/physics/math/PassReferenceTrig.swift" \
 "$lab/frame/helios-product-glow-x42/CityBuildingGlow.swift" "$lab/frame/helios-product-skyrail-relic-x42/CityHeliosRailRelic.swift" \
 "$q/CityHeliosVisualResourcesX43.swift" "$q/VisualResourceChecks.swift" -o "$tmp/host"
"$tmp/host" "$tmp/CityHeliosVisualAssetsX43"
