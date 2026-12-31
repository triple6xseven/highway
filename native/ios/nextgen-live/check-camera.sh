#!/usr/bin/env bash
# Usage: check-camera.sh projected-Sport-source-dir staged-product-graph-dir
# Inputs from the project's authenticated nextgen-sport source projection/overlay.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
force="$1"; graph="$2"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
# Reuse the exact pure value types without dragging in the unrelated old City owner.
python3 - "$graph/CityVehiclePose.swift" "$tmp/VehicleModel.swift" <<'PY'
import sys
from pathlib import Path
src=Path(sys.argv[1]).read_text()
a=src.index('struct CityVehicleModel:Equatable')
b=src.index('/// Immutable projection',a)
Path(sys.argv[2]).write_text('import Foundation\n#if canImport(simd)\nimport simd\n#endif\n'+src[a:b])
PY
srcs=()
for f in WorldTopology TidalSwitchyard AfterglowRoadSurface AfterglowRoadMeshPatch TidalBiomeField TidalDistrictMesh TidalWorldSurface TidalObstacleField TidalSportSession TidalGroundedImpact NativeRendererMath; do
  srcs+=("$graph/$f.swift")
done
cp "$here/CameraChecks.swift.txt" "$tmp/CameraChecks.swift"
extra=()
if [[ "$(uname -s)" == "Linux" ]];then
  "${CC:-cc}" -c "$here/camera-alloc.c" -o "$tmp/alloc.o"
  extra=(-DTIDAL_COUNT_ALLOC "$tmp/alloc.o" -Xlinker --wrap=swift_allocObject -Xlinker --wrap=swift_slowAlloc)
fi
"${SWIFTC:-swiftc}" -O -whole-module-optimization -swift-version 5 -parse-as-library -DHIGHWAY_CONTACT_SUPPORT_HOST_ONLY \
  "$force"/*.swift "${srcs[@]}" "$tmp/VehicleModel.swift" "$here/TidalLivePresentation.swift" "$tmp/CameraChecks.swift" \
  "${extra[@]}" -o "$tmp/checks"
"$tmp/checks"
