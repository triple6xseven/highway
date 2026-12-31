#!/usr/bin/env bash
# check-visibility-metal.sh projectedSportDir stagedLiveGraph repoNativeIOSDir BASE_JSON SIDECAR_JSON outputDir
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
force="$1";graph="$2";ios="$3";base="$4";side="$5";out="$6"
tmp="$(mktemp -d)";trap 'rm -rf "$tmp"' EXIT
[[ "$(uname -s)" == Darwin ]] || { echo 'actual Apple SDK/Metal host required' >&2;exit 1; }
python3 -B "$here/prepare-visibility-metal.py" "$ios" "$tmp"
python3 -B "$here/project-dependencies.py" "$graph" "$tmp"
srcs=()
for n in WorldTopology TidalSwitchyard AfterglowRoadSurface AfterglowRoadMeshPatch TidalBiomeField TidalDistrictMesh TidalWorldSurface TidalObstacleField TidalSportSession TidalGroundedImpact NativeRendererMath ZxcMaterialResource TidalPreparedDistrict TidalLivePresentation; do srcs+=("$graph/$n.swift"); done
cp "$here/AppleTidalVisibilityChecks.swift.txt" "$tmp/Checks.swift"
ng="$ios/nextgen"
xcrun --sdk macosx metal -c "$ng/district/TidalDistrictPreview.metal" -o "$tmp/tidal.air"
xcrun --sdk macosx metallib "$tmp/tidal.air" -o "$tmp/tidal.metallib"
xcrun --sdk macosx metal -c "$ios/renderer/materials/ZxcMaterialShaders.metal" -o "$tmp/zxc.air"
xcrun --sdk macosx metallib "$tmp/zxc.air" -o "$tmp/zxc.metallib"
xcrun --sdk macosx swiftc -O -whole-module-optimization -swift-version 5 -parse-as-library -DHIGHWAY_CONTACT_SUPPORT_HOST_ONLY -DHIGHWAY_TIDAL_VISIBILITY_TEST \
 "$force"/*.swift "${srcs[@]}" "$ng/lighting/AfterglowLighting.swift" "$ng/lighting/AfterglowShadowGrid.swift" \
 "$ios/nextgen-visibility/TidalVisibilityPlan.swift" "$here/TidalVisibilityFrames.swift" "$tmp"/*.swift -o "$tmp/checks"
"$tmp/checks" "$tmp/tidal.metallib" "$tmp/zxc.metallib" "$base" "$side" "$out"
