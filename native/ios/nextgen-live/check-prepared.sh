#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
force="$1";graph="$2"
tmp="$(mktemp -d)";trap 'rm -rf "$tmp"' EXIT
cp "$here/PreparedChecks.swift.txt" "$tmp/PreparedChecks.swift"
src=()
for f in WorldTopology TidalSwitchyard AfterglowRoadSurface AfterglowRoadMeshPatch TidalBiomeField TidalDistrictMesh TidalWorldSurface TidalObstacleField TidalSportSession TidalGroundedImpact TidalPreparedDistrict; do src+=("$graph/$f.swift");done
"${SWIFTC:-swiftc}" -O -whole-module-optimization -swift-version 5 -parse-as-library "$force"/*.swift "${src[@]}" "$tmp/PreparedChecks.swift" -o "$tmp/prepared"
"$tmp/prepared"
