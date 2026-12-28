#!/bin/sh
# Portable actual source witness, independent Apple SDK and GPU lanes.
set -eu
mode=${1:---cpu-only};case "$mode" in --cpu-only|--ios-sdk|--metal) ;; *) exit 2;; esac
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
world="$here/../../../world";physics="$world/../../core/physics";renderer="$world/../../renderer";pose="$here/../../vehicle-pose"
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT HUP INT TERM
node "$world/vehicle-session/tests/generate-session-oracle.mjs" "$tmp/session.json"
node "$pose/tests/generate-pose-oracle.mjs" "$tmp/session.json" "$tmp/pose.json"
node "$here/generate-draw-oracle.mjs" "$tmp/pose.json" "$tmp/draw.json"
set -- "$world/CityTileArchive.swift" "$world/contact/CityContact.swift" "$world/vehicle-support/CityVehicleSupport.swift" \
 "$world/vehicle-motion/CityVehicleMotion.swift" "$world/vehicle-controls/CityVehicleControls.swift" "$world/vehicle-tyres/CityVehicleTyres.swift" \
 "$physics/math/PassReferenceTrig.swift" "$physics/integration/PassMotion.swift" "$physics/integration/PassMotionData.generated.swift" \
 "$physics/assists/PassAssists.swift" "$physics/assists/PassAssistData.generated.swift" "$physics/PassDrivetrain.swift" "$physics/StockPassData.generated.swift" "$physics/TickClock.swift" \
 "$physics/tires/PassTires.swift" "$physics/tires/StockPassTireData.generated.swift" "$physics/suspension/PassSuspension.swift" "$physics/suspension/PassSuspensionData.generated.swift" \
 "$physics/session/GroundedPassSession.swift" "$physics/session/PassSessionData.generated.swift" "$physics/route/CanyonPassRoute.swift" "$physics/route/CanyonRouteData.generated.swift" \
 "$world/vehicle-recover-transition/CityRecoverTransition.swift" "$world/vehicle-checkpoint/CityCheckpoint.swift" \
 "$world/vehicle-green-start/CityGreenStart.swift" "$world/vehicle-traffic-qualification/CityTrafficRegistry.swift" "$world/vehicle-traffic-qualification/CityTrafficResponse.swift" \
 "$world/vehicle-street-response/CityStreetResponse.swift" \
 "$physics/rail/CanyonRailContact.swift" "$physics/rail/StockRailData.generated.swift" "$world/vehicle-session/CityVehicleSession.swift" "$renderer/NativeRendererMath.swift" "$pose/CityVehiclePose.swift" "$here/../CityVehicleDrawContract.swift"
if [ -f "$world/vehicle-wall-response/CityGroundedWallResponse.swift" ];then set -- "$@" "$world/vehicle-wall-response/CityGroundedWallResponse.swift";fi
swiftc -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library "$@" "$here/VehicleDrawHostChecks.swift" -o "$tmp/host"
"$tmp/host" "$world/fixtures/HeliosOrbitalTiles.json" "$tmp/draw.json"
if [ "$mode" != --cpu-only ];then
 set -- "$@" "$renderer/materials/ZxcMaterialResource.swift" "$renderer/materials/ZxcMaterialMetal.swift" "$here/../NativeCityVehicleDraw.swift"
 if [ "$mode" = --ios-sdk ];then
  sdk=$(xcrun --sdk iphoneos --show-sdk-path)
  xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios16.0 -sdk "$sdk" "$@"
  xcrun --sdk iphoneos metal -c "$renderer/materials/ZxcMaterialShaders.metal" -o "$tmp/vehicle-ios.air"
  echo 'CITY_VEHICLE_DRAW_IOS_SDK_PASS actual Apple compilation, not a Metal draw'
 else
  swiftc -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library -D HIGHWAY_CITY_VEHICLE_DRAW_METAL_TEST "$@" "$here/VehicleDrawMetalChecks.swift" -o "$tmp/metal"
  xcrun --sdk macosx metal -c "$renderer/materials/ZxcMaterialShaders.metal" -o "$tmp/vehicle.air"
  xcrun --sdk macosx metallib "$tmp/vehicle.air" -o "$tmp/vehicle.metallib"
  "$tmp/metal" "$world/fixtures/HeliosOrbitalTiles.json" "$renderer/assets/ZxcMobile.json" "$renderer/assets/materials/ZxcMobile.materials.json" "$tmp/vehicle.metallib"
 fi
fi
