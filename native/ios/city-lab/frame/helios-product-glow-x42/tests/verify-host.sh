#!/bin/bash
set -euo pipefail
q=$(cd "$(dirname "$0")/.."&&pwd -P);world=$(cd "$q/../../world"&&pwd -P)
tmp=$(mktemp -d);trap 'rm -rf -- "$tmp"' EXIT
gzip -dc "$q/SourceGlowViews.v1.json.gz" > "$tmp/views.json"
python3 "$q/tests/verify-gles.py" "$tmp/projection.bin" "$tmp/sample.gz"
# Exact fixed original source GPU witness on the recorded Mesa profile.
gzip -dc "$tmp/sample.gz" > "$tmp/sample.bin"
gzip -dc "$q/SourceGlowProjection.v1.bin.gz" > "$tmp/sealed-sample.bin"
cmp "$tmp/sample.bin" "$tmp/sealed-sample.bin"
"${SWIFTC:-swiftc}" -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library "$world/CityTileArchive.swift" "$q/CityBuildingGlow.swift" "$q/CityBuildingGlowMetal.swift" "$q/tests/ProjectionChecks.swift" "$q/tests/HostChecks.swift" -o "$tmp/check"
"$tmp/check" "$q" "$tmp/views.json" "$tmp/projection.bin"
