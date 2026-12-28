#!/bin/sh
# Actual source model/steering/scene-bearing parity. No renderer activation.
set -eu
mode=${1:---cpu-only}; case "$mode" in --cpu-only|--ios-sdk|--negative) ;; *) exit 2;; esac
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
world="$here/../../../world"; physics="$world/../../core/physics"; renderer="$world/../../renderer"
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT HUP INT TERM
node "$world/vehicle-session/tests/generate-session-oracle.mjs" "$tmp/session.json"
node "$here/generate-pose-oracle.mjs" "$tmp/session.json" "$tmp/pose.json"
set -- "$world/CityTileArchive.swift" "$world/contact/CityContact.swift" "$world/vehicle-support/CityVehicleSupport.swift" \
  "$world/vehicle-motion/CityVehicleMotion.swift" "$world/vehicle-controls/CityVehicleControls.swift" "$world/vehicle-tyres/CityVehicleTyres.swift" \
  "$physics/math/PassReferenceTrig.swift" "$physics/integration/PassMotion.swift" "$physics/integration/PassMotionData.generated.swift" \
  "$physics/assists/PassAssists.swift" "$physics/assists/PassAssistData.generated.swift" "$physics/PassDrivetrain.swift" "$physics/StockPassData.generated.swift" "$physics/TickClock.swift" \
  "$physics/tires/PassTires.swift" "$physics/tires/StockPassTireData.generated.swift" "$physics/suspension/PassSuspension.swift" "$physics/suspension/PassSuspensionData.generated.swift" \
  "$physics/session/GroundedPassSession.swift" "$physics/session/PassSessionData.generated.swift" "$physics/route/CanyonPassRoute.swift" "$physics/route/CanyonRouteData.generated.swift" \
  "$world/vehicle-recover-transition/CityRecoverTransition.swift" "$world/vehicle-checkpoint/CityCheckpoint.swift" \
  "$world/vehicle-green-start/CityGreenStart.swift" "$world/vehicle-traffic-qualification/CityTrafficRegistry.swift" "$world/vehicle-traffic-qualification/CityTrafficResponse.swift" \
  "$world/vehicle-street-response/CityStreetResponse.swift" \
  "$physics/rail/CanyonRailContact.swift" "$physics/rail/StockRailData.generated.swift" "$world/vehicle-session/CityVehicleSession.swift" "$renderer/NativeRendererMath.swift"
# The separately owned x15 session may later depend on this existing
# grounded-wall component. Include its real file when present; no math copy.
if [ -f "$world/vehicle-wall-response/CityGroundedWallResponse.swift" ]; then
  set -- "$@" "$world/vehicle-wall-response/CityGroundedWallResponse.swift"
fi
pose="$here/../CityVehiclePose.swift"
swiftc -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library "$@" "$pose" "$here/VehiclePoseChecks.swift" -o "$tmp/checks"
"$tmp/checks" "$world/fixtures/HeliosOrbitalTiles.json" "$tmp/pose.json"
if [ "$mode" = --ios-sdk ]; then
  sdk=$(xcrun --sdk iphoneos --show-sdk-path)
  xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios16.0 -sdk "$sdk" "$@" "$pose"
  echo 'CITY_VEHICLE_POSE_IOS_SDK_PASS actual Apple compilation, not a Metal draw'
elif [ "$mode" = --negative ]; then
  # Compile actual wrong transforms independently; a compiler failure is
  # NOT a passing negative control. The original source oracle must fail.
  for mutant in yaw spin pivot bearing; do
    python3 - "$pose" "$tmp/mutant.swift" "$mutant" <<'PYTHON'
import sys
from pathlib import Path
source=Path(sys.argv[1]).read_text()
pairs={
    'yaw':('.then(.y(-b.azimuth))','.then(.y(b.azimuth))'),
    'spin':('rearSpin=elapsed>0 ? (old.rearSpin+p.rearWheel*elapsed).truncatingRemainder(dividingBy:tau):old.rearSpin','rearSpin=frontSpin'),
    'pivot':('then(.translation(SIMD3(0,-0.347,0)))','then(.translation(SIMD3(0,-0.25,0)))'),
    'bearing':('bearing=Self.angle(old.sceneBearing+error * -expm1(-dt*rate))','bearing=direction')}
old,new=pairs[sys.argv[3]];assert source.count(old)==1
Path(sys.argv[2]).write_text(source.replace(old,new))
PYTHON
    swiftc -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library "$@" "$tmp/mutant.swift" "$here/VehiclePoseChecks.swift" -o "$tmp/mutant"
    if "$tmp/mutant" "$world/fixtures/HeliosOrbitalTiles.json" "$tmp/pose.json" > "$tmp/mutant.log" 2>&1; then
      echo "wrong $mutant survived oracle" >&2; exit 1
    fi
    grep -Eq 'source (matrix|rack/spin/bearing/base) error' "$tmp/mutant.log" || { cat "$tmp/mutant.log" >&2; exit 1; }
    echo "CITY_VEHICLE_POSE_MUTANT_REJECTED $mutant $(head -n 1 "$tmp/mutant.log")"
  done
fi
