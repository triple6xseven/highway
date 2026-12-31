#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(git -C "$here" rev-parse --show-toplevel)"
tmp="$(mktemp -d)";trap 'rm -rf "$tmp"' EXIT
compiler="${SWIFTC:-swiftc}"
"$compiler" -O "$here/world-topology/WorldTopology.swift" "$here/world-topology/TidalSwitchyard.swift" "$here/world-topology/tests/main.swift" -o "$tmp/topology"
"$tmp/topology"
"$compiler" -O -parse-as-library "$here/biomes/TidalBiomeField.swift" "$here/biomes/tests/TidalBiomeChecks.swift" -o "$tmp/biomes"
"$tmp/biomes"
bash "$here/road-surface/tests/check.sh"
"$compiler" -O "$here/lighting/AfterglowLighting.swift" "$here/lighting/AfterglowShadowGrid.swift" "$here/lighting/tests/main.swift" -o "$tmp/light"
"$tmp/light"
bash "$here/interface/tests/check.sh" "$repo"
bash "$here/streaming/check.sh"
cp "$here/district/Checks.swift.txt" "$tmp/DistrictChecks.swift"
"$compiler" -O "$here/world-topology/WorldTopology.swift" "$here/world-topology/TidalSwitchyard.swift" "$here/road-surface/AfterglowRoadSurface.swift" "$here/road-surface/AfterglowRoadMeshPatch.swift" "$here/biomes/TidalBiomeField.swift" "$here/district/TidalDistrictMesh.swift" "$tmp/DistrictChecks.swift" -o "$tmp/district"
"$tmp/district"
echo "ASHLEY_NEXTGEN_HOST_SUITE_PASS modules=6 integratedDistrict=true actualGPU=false noIPA=true"
