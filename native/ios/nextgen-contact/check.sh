#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
ng="$(dirname "$here")/nextgen"
tmp="$(mktemp -d)";trap 'rm -rf "$tmp"' EXIT
cp "$here/Checks.swift.txt" "$tmp/Checks.swift"
"${SWIFTC:-swiftc}" -O "$ng/world-topology/WorldTopology.swift" "$ng/world-topology/TidalSwitchyard.swift" "$ng/road-surface/AfterglowRoadSurface.swift" "$ng/road-surface/AfterglowRoadMeshPatch.swift" "$ng/biomes/TidalBiomeField.swift" "$ng/district/TidalDistrictMesh.swift" "$here/TidalWorldSurface.swift" "$here/TidalObstacleField.swift" "$tmp/Checks.swift" -o "$tmp/contact"
"$tmp/contact"
