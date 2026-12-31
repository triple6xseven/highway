#!/usr/bin/env bash
# check-metal.sh projectedSportDir stagedProductGraph nextgenDirectory presentationSwift baseJSON sidecarJSON outputDir
# The separate pipeline's whole-product iPhoneOS SDK check must ALSO run.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
force="$1"; graph="$2"; ng="$3"; camera="$4"; base="$5"; side="$6"; out="$7"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
[[ "$(uname -s)" == Darwin ]] || { echo 'real Apple SDK/Metal host required' >&2; exit 1; }
python3 - "$graph" "$tmp" <<'PY'
from pathlib import Path
import sys
g,t=map(Path,sys.argv[1:])
def cut(name,a,b,out,preamble='import Foundation\nimport simd\nimport Metal\n'):
 s=(g/(name+'.swift')).read_text();i=s.index(a);j=s.index(b,i)
 (t/(out+'.swift')).write_text(preamble+s[i:j])
# Use verbatim declarations from the staged product graph, not mock dependencies.
cut('CityVehiclePose','struct CityVehicleModel:Equatable','/// Immutable projection','CarModel')
cut('CityVehicleDrawContract','struct CityVehicleDrawResource:Equatable','/// Bounded fixed','StockResource')
cut('ZxcMaterialMetal','struct ZxcMaterialUniforms','final class ZxcMaterialMetal','StockUniforms')
cut('CityStageAdvancedMetalResources','enum CityDrawableAttachmentPolicy','struct CityLandmarkBundlePaths','AttachmentPolicy')
s=(g/'CityStageAdvancedMetalResources.swift').read_text();a=s.index('extension CityDrawableAttachmentPolicy');b=s.index('struct CityDrawableContractFailure',a)
with (t/'AttachmentPolicy.swift').open('a') as f:f.write(s[a:b])
PY
srcs=()
for n in WorldTopology TidalSwitchyard AfterglowRoadSurface AfterglowRoadMeshPatch TidalBiomeField TidalDistrictMesh TidalWorldSurface TidalObstacleField TidalSportSession TidalGroundedImpact NativeRendererMath ZxcMaterialResource; do srcs+=("$graph/$n.swift"); done
cp "$here/AppleTidalLiveMetalSmoke.swift.txt" "$tmp/Smoke.swift"
xcrun --sdk macosx metal -c "$ng/district/TidalDistrictPreview.metal" -o "$tmp/tidal.air"
xcrun --sdk macosx metallib "$tmp/tidal.air" -o "$tmp/tidal.metallib"
xcrun --sdk macosx metal -c "$ng/../renderer/materials/ZxcMaterialShaders.metal" -o "$tmp/zxc.air"
xcrun --sdk macosx metallib "$tmp/zxc.air" -o "$tmp/zxc.metallib"
xcrun --sdk macosx swiftc -O -whole-module-optimization -swift-version 5 -parse-as-library -DHIGHWAY_CONTACT_SUPPORT_HOST_ONLY -DHIGHWAY_TIDAL_LIVE_METAL_TEST \
 "$force"/*.swift "${srcs[@]}" "$ng/lighting/AfterglowLighting.swift" "$ng/lighting/AfterglowShadowGrid.swift" \
 "$camera" "$here/TidalLiveMetal.swift" "$tmp"/*.swift -o "$tmp/checks"
"$tmp/checks" "$tmp/tidal.metallib" "$tmp/zxc.metallib" "$base" "$side" "$out"
