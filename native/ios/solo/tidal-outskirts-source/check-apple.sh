#!/usr/bin/env bash
set -euo pipefail
d="$(cd "$(dirname "$0")" && pwd)"; ng="$(cd "$d/../../nextgen" && pwd)"
out="${1:?new artifact directory}"; test ! -e "$out"; t="$(mktemp -d)"; trap 'rm -rf -- "$t"' EXIT
[[ "$(uname -s)" == Darwin ]]
python3 -B "$d/overlay.py" "$ng/district/TidalDistrictMesh.swift" "$t/Mesh.swift"
python3 -B "$d/prepare-apple.py" "$ng/district/AppleDistrictPreview.swift.txt" "$t/Preview.swift"
xcrun --sdk iphoneos metal -std=metal3.0 -mios-version-min=16.0 -fno-fast-math -c "$ng/district/TidalDistrictPreview.metal" -o "$t/ios.air"
xcrun --sdk iphoneos metallib "$t/ios.air" -o "$t/ios.metallib"
xcrun --sdk macosx metal -std=metal3.0 -mmacosx-version-min=13.0 -fno-fast-math -c "$ng/district/TidalDistrictPreview.metal" -o "$t/mac.air"
xcrun --sdk macosx metallib "$t/mac.air" -o "$t/mac.metallib"
inputs=("$ng/world-topology/WorldTopology.swift" "$ng/world-topology/TidalSwitchyard.swift" "$ng/road-surface/AfterglowRoadSurface.swift" "$ng/road-surface/AfterglowRoadMeshPatch.swift" "$ng/biomes/TidalBiomeField.swift" "$ng/lighting/AfterglowLighting.swift" "$ng/lighting/AfterglowShadowGrid.swift" "$t/Mesh.swift")
xcrun --sdk iphoneos swiftc -target arm64-apple-ios16.0 -sdk "$(xcrun --sdk iphoneos --show-sdk-path)" -typecheck "${inputs[@]}"
xcrun --sdk macosx swiftc -O -parse-as-library "${inputs[@]}" "$t/Preview.swift" -o "$t/test"
"$t/test" "$t/mac.metallib" "$out"
python3 -B "$d/verify-apple.py" "$out"
