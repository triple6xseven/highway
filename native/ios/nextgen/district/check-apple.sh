#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
base="$(dirname "$here")"
output="$1"; tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
bash "$base/lighting/tests/check-apple.sh"
xcrun --sdk iphoneos metal -std=metal3.0 -mios-version-min=16.0 -fno-fast-math -c "$here/TidalDistrictPreview.metal" -o "$tmp/ios.air"
xcrun --sdk iphoneos metallib "$tmp/ios.air" -o "$tmp/ios.metallib"
xcrun --sdk macosx metal -std=metal3.0 -mmacosx-version-min=13.0 -fno-fast-math -c "$here/TidalDistrictPreview.metal" -o "$tmp/mac.air"
xcrun --sdk macosx metallib "$tmp/mac.air" -o "$tmp/preview.metallib"
cp "$here/AppleDistrictPreview.swift.txt" "$tmp/AppleDistrictPreview.swift"
xcrun --sdk macosx swiftc -O -parse-as-library "$base/world-topology/WorldTopology.swift" "$base/world-topology/TidalSwitchyard.swift" "$base/road-surface/AfterglowRoadSurface.swift" "$base/road-surface/AfterglowRoadMeshPatch.swift" "$base/biomes/TidalBiomeField.swift" "$base/lighting/AfterglowLighting.swift" "$base/lighting/AfterglowShadowGrid.swift" "$here/TidalDistrictMesh.swift" "$tmp/AppleDistrictPreview.swift" -o "$tmp/district"
"$tmp/district" "$tmp/preview.metallib" "$output"
