#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
ng="$here/../nextgen"
tmp="$(mktemp -d)";trap 'rm -rf "$tmp"' EXIT
cp "$here/Checks.swift.txt" "$tmp/Checks.swift"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -parse-as-library "$ng/world-topology/WorldTopology.swift" "$ng/world-topology/TidalSwitchyard.swift" "$ng/road-surface/AfterglowRoadSurface.swift" "$ng/road-surface/AfterglowRoadMeshPatch.swift" "$ng/biomes/TidalBiomeField.swift" "$ng/district/TidalDistrictMesh.swift" "$here/../nextgen-contact/TidalWorldSurface.swift" "$here/TidalVisibilityPlan.swift" "$tmp/Checks.swift" -o "$tmp/checks"
"$tmp/checks"
