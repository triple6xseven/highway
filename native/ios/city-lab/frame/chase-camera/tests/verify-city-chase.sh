#!/bin/sh
# Actual source geometry and original stock reduced City Chase, not game UI.
set -eu
mode=${1:---cpu-only};case "$mode" in --cpu-only|--ios-sdk|--negative) ;; *) exit 2;; esac
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
world="$here/../../../world";physics="$world/../../core/physics";renderer="$world/../../renderer";pose="$here/../../vehicle-pose"
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT HUP INT TERM
node "$world/vehicle-session/tests/generate-session-oracle.mjs" "$tmp/session.json"
node "$pose/tests/generate-pose-oracle.mjs" "$tmp/session.json" "$tmp/pose.json"
node "$here/generate-chase-oracle.mjs" "$tmp/session.json" "$tmp/pose.json" "$tmp/chase.json"
set -- "$world/CityTileArchive.swift" "$world/contact/CityContact.swift" "$world/vehicle-support/CityVehicleSupport.swift" \
 "$world/vehicle-motion/CityVehicleMotion.swift" "$world/vehicle-controls/CityVehicleControls.swift" "$world/vehicle-tyres/CityVehicleTyres.swift" \
 "$physics/math/PassReferenceTrig.swift" "$physics/integration/PassMotion.swift" "$physics/integration/PassMotionData.generated.swift" \
 "$physics/assists/PassAssists.swift" "$physics/assists/PassAssistData.generated.swift" "$physics/PassDrivetrain.swift" "$physics/StockPassData.generated.swift" "$physics/TickClock.swift" \
 "$physics/tires/PassTires.swift" "$physics/tires/StockPassTireData.generated.swift" "$physics/suspension/PassSuspension.swift" "$physics/suspension/PassSuspensionData.generated.swift" \
 "$physics/session/GroundedPassSession.swift" "$physics/session/PassSessionData.generated.swift" "$physics/route/CanyonPassRoute.swift" "$physics/route/CanyonRouteData.generated.swift" \
 "$world/vehicle-recover-transition/CityRecoverTransition.swift" "$world/vehicle-checkpoint/CityCheckpoint.swift" \
 "$world/vehicle-green-start/CityGreenStart.swift" "$world/vehicle-traffic-qualification/CityTrafficRegistry.swift" "$world/vehicle-traffic-qualification/CityTrafficResponse.swift" \
 "$world/vehicle-street-response/CityStreetResponse.swift" \
 "$physics/rail/CanyonRailContact.swift" "$physics/rail/StockRailData.generated.swift" "$world/vehicle-session/CityVehicleSession.swift" "$renderer/NativeRendererMath.swift" "$pose/CityVehiclePose.swift"
worldSource="$here/../CityChaseWorld.swift";cameraSource="$here/../CityChaseCamera.swift"
if [ -f "$world/vehicle-wall-response/CityGroundedWallResponse.swift" ];then set -- "$@" "$world/vehicle-wall-response/CityGroundedWallResponse.swift";fi
swiftc -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library -D HIGHWAY_CITY_CHASE_HOST_ONLY "$@" "$worldSource" "$cameraSource" "$here/CityChaseChecks.swift" -o "$tmp/checks"
"$tmp/checks" "$world/fixtures/HeliosOrbitalTiles.json" "$tmp/chase.json"
if [ "$mode" = --ios-sdk ];then
 sdk=$(xcrun --sdk iphoneos --show-sdk-path)
 xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios16.0 -sdk "$sdk" "$@" "$worldSource" "$cameraSource"
 echo 'CITY_CHASE_IOS_SDK_PASS actual Apple compilation, no app/camera GPU execution'
elif [ "$mode" = --negative ];then
 # Compile two wrong independent real implementations: physical body-wall
 # occupancy is NOT the camera nearby list; immediate extension is NOT the
 # original boom's damped release. Compile error alone never counts green.
 for mutant in bodyMask snapBoom;do
  case "$mutant" in
   bodyMask) input="$worldSource";other="$cameraSource";old='window.nearbyStaticIDs';new='window.wallCandidateIDs';witness='actual source midpoint/static first-hit order' ;;
   snapBoom) input="$cameraSource";other="$worldSource";old='length=min(first.allowed,(1-f)*old+f*first.allowed)';new='length=first.allowed';witness='source' ;;
  esac
  python3 - "$input" "$tmp/mutant.swift" "$old" "$new" <<'PYTHON'
import sys
from pathlib import Path
source=Path(sys.argv[1]).read_text();assert source.count(sys.argv[3])==1
Path(sys.argv[2]).write_text(source.replace(sys.argv[3],sys.argv[4]))
PYTHON
  swiftc -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library -D HIGHWAY_CITY_CHASE_HOST_ONLY "$@" "$other" "$tmp/mutant.swift" "$here/CityChaseChecks.swift" -o "$tmp/mutant"
  if "$tmp/mutant" "$world/fixtures/HeliosOrbitalTiles.json" "$tmp/chase.json" > "$tmp/mutant.log" 2>&1;then echo "wrong $mutant survived" >&2;exit 1;fi
  grep -Fq "$witness" "$tmp/mutant.log" || { cat "$tmp/mutant.log" >&2;exit 1; }
  echo "CITY_CHASE_MUTANT_REJECTED $mutant $(head -n1 "$tmp/mutant.log")"
 done
fi
