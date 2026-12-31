#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
base="$(dirname "$here")"
ng="$base/nextgen"
tmp="$(mktemp -d)";trap 'rm -rf "$tmp"' EXIT
python3 -B "$here/project-source.py" "$1" "$tmp/source"
cp "$here/Checks.swift.txt" "$tmp/Checks.swift"
node "$here/air-oracle.mjs" "$2" "$tmp/oracle.json"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -swift-version 5 -parse-as-library "$tmp/source/"*.swift "$ng/world-topology/WorldTopology.swift" "$ng/world-topology/TidalSwitchyard.swift" "$ng/road-surface/AfterglowRoadSurface.swift" "$ng/road-surface/AfterglowRoadMeshPatch.swift" "$ng/biomes/TidalBiomeField.swift" "$ng/district/TidalDistrictMesh.swift" "$base/nextgen-contact/TidalWorldSurface.swift" "$base/nextgen-contact/TidalObstacleField.swift" "$here/TidalSportSession.swift" "$here/TidalGroundedImpact.swift" "$tmp/Checks.swift" -o "$tmp/checks"
"$tmp/checks" "$tmp/oracle.json"
