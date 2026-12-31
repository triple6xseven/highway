#!/usr/bin/env bash
# check-visibility-host.sh projectedSportDir stagedLiveGraph repoNativeIOSDir
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
force="$1"; graph="$2"; ios="$3"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
python3 -B "$here/prepare-visibility-metal.py" "$ios" "$tmp"
python3 -B "$here/project-dependencies.py" "$graph" "$tmp"
srcs=()
for n in WorldTopology TidalSwitchyard AfterglowRoadSurface AfterglowRoadMeshPatch TidalBiomeField TidalDistrictMesh TidalWorldSurface TidalObstacleField TidalSportSession TidalGroundedImpact NativeRendererMath TidalPreparedDistrict TidalLivePresentation; do srcs+=("$graph/$n.swift"); done
cp "$here/VisibilityHostChecks.swift.txt" "$tmp/Checks.swift"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -swift-version 5 -parse-as-library -DHIGHWAY_CONTACT_SUPPORT_HOST_ONLY \
 "$force"/*.swift "${srcs[@]}" "$ios/nextgen-visibility/TidalVisibilityPlan.swift" \
 "$here/TidalVisibilityFrames.swift" "$tmp/QualifiedTidalRoutes.swift" "$tmp/CarModel.swift" "$tmp/Checks.swift" -o "$tmp/checks"
"$tmp/checks"
