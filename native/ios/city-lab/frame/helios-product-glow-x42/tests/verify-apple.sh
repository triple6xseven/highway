#!/bin/bash
set -euo pipefail
q=$(cd "$(dirname "$0")/.."&&pwd -P);world=$(cd "$q/../../world"&&pwd -P)
tmp=$(mktemp -d);trap 'rm -rf -- "$tmp"' EXIT
gzip -dc "$q/SourceGlowViews.v1.json.gz" > "$tmp/views.json"
gzip -dc "$q/SourceGlowProjection.v1.bin.gz" > "$tmp/projection.bin"
"${SWIFTC:-swiftc}" -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library "$world/CityTileArchive.swift" "$q/CityBuildingGlow.swift" "$q/CityBuildingGlowMetal.swift" "$q/tests/AppleGlowChecks.swift" -o "$tmp/apple"
"$tmp/apple" "$q" "$tmp/views.json" "$tmp/projection.bin"
