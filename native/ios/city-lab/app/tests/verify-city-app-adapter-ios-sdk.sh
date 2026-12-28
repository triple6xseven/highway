#!/bin/bash
# Actual iPhoneOS SDK check for the new inactive UIKit/Metal adapter. It
# requires the exact separately reviewed live-material stage and package
# owners to be composed first; no stub UIKit, synthetic MTLDevice or fallback.
set -euo pipefail
[[ "$(uname -s)" == Darwin ]]
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
app="$here/..";city="$app/..";stage="$city/stage";world="$city/world";frame="$city/frame";replay="$city/visual-replay";terrain="$frame/terrain";stock="$terrain/metal";composite="$frame/composite-metal";pose="$frame/vehicle-pose";draw="$frame/vehicle-draw";chase="$frame/chase-camera"
physics="$city/../core/physics";renderer="$city/../renderer";assets="$renderer/assets/contract";pack="$assets/palm-pack";palm="$pack/metal";input="$city/../platform/input"
packageSwift="$city/package/CityPracticeResourceBundle.swift"
test "$(shasum -a 256 "$packageSwift" | cut -d' ' -f1)" = 134ac9cbc9d505bfed40934e40a8e15cb2dbff487f91979eb6ddd3d0e9b6330f
for row in \
 'd2c0d241afb5f663b0d28977fcd81ef6ef1d5cd0 LandscapeArrowInput.swift' \
 '4d39f6505f69db950a99e3231ebee3b201937ad3 LandscapeArrowData.generated.swift' \
 '533b53e1391a934a41139c1a6255256395564337 surface/ArrowTouchDispatch.swift' \
 '59ca1fbaa85fa82cbb4ba8226382bd305469907f surface/ArrowSurfaceLayout.swift' \
 'ec37c7565182a95160314a943c9ee5c9458a7990 surface/NativeArrowTouchSurface.swift';do
  test "$(git hash-object "$input/${row#* }")" = "${row%% *}"
done
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT HUP INT TERM
sdk=$(xcrun --sdk iphoneos --show-sdk-path);test -d "$sdk";xcrun --sdk iphoneos --show-sdk-version
sourceFiles=("$world/vehicle-wall-response/CityGroundedWallResponse.swift" "$world/CityTileArchive.swift" "$world/contact/CityContact.swift" "$world/vehicle-support/CityVehicleSupport.swift"
 "$world/vehicle-motion/CityVehicleMotion.swift" "$world/vehicle-controls/CityVehicleControls.swift" "$world/vehicle-tyres/CityVehicleTyres.swift"
 "$world/vehicle-recover-transition/CityRecoverTransition.swift" "$world/vehicle-checkpoint/CityCheckpoint.swift"
 "$world/vehicle-green-start/CityGreenStart.swift" "$world/vehicle-traffic-qualification/CityTrafficRegistry.swift" "$world/vehicle-traffic-qualification/CityTrafficResponse.swift"
 "$world/vehicle-street-response/CityStreetResponse.swift"
 "$world/vehicle-session/CityVehicleSession.swift" "$physics/math/PassReferenceTrig.swift" "$physics/integration/PassMotion.swift" "$physics/integration/PassMotionData.generated.swift"
 "$physics/assists/PassAssists.swift" "$physics/assists/PassAssistData.generated.swift" "$physics/PassDrivetrain.swift" "$physics/StockPassData.generated.swift" "$physics/TickClock.swift"
 "$physics/tires/PassTires.swift" "$physics/tires/StockPassTireData.generated.swift" "$physics/suspension/PassSuspension.swift" "$physics/suspension/PassSuspensionData.generated.swift"
 "$physics/session/GroundedPassSession.swift" "$physics/session/PassSessionData.generated.swift" "$physics/route/CanyonPassRoute.swift" "$physics/route/CanyonRouteData.generated.swift"
 "$physics/rail/CanyonRailContact.swift" "$physics/rail/StockRailData.generated.swift" "$renderer/NativeRendererMath.swift" "$pose/CityVehiclePose.swift")
visualFiles=("$assets/NativeAssetCatalog.swift" "$frame/CityFrameBinding.swift" "$terrain/CityTerrainPack.swift"
 "$pack/NativePalmPack.swift" "$pack/NativePalmInstance.swift" "$palm/NativePalmDrawContract.swift" "$replay/CityVisualReplay.swift"
 "$stock/CityStockTerrainContract.swift" "$composite/CityCompositeAdmission.swift" "$draw/CityVehicleDrawContract.swift")
chaseFiles=("$chase/CityChaseWorld.swift" "$chase/CityChaseCamera.swift" "$composite/CitySharedChaseView.swift" "$frame/live-material-qualification/CityLiveClearMaterial.swift")
metalFiles=("$stock/NativeCityStockTerrainMetal.swift" "$palm/NativePalmMetal.swift" "$composite/NativeCityCompositeMetal.swift"
 "$renderer/materials/ZxcMaterialResource.swift" "$renderer/materials/ZxcMaterialMetal.swift" "$draw/NativeCityVehicleDraw.swift")
xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios16.0 -sdk "$sdk" -module-cache-path "$tmp/iosmodules" \
 -D HIGHWAY_CITY_STAGE_METAL -D HIGHWAY_CITY_CHASE_VIEW "${sourceFiles[@]}" "${visualFiles[@]}" "${chaseFiles[@]}" "${metalFiles[@]}" "$stage/CityPracticeStage.swift" "$packageSwift" \
 "$input/LandscapeArrowInput.swift" "$input/LandscapeArrowData.generated.swift" "$input/surface/ArrowTouchDispatch.swift" "$input/surface/ArrowSurfaceLayout.swift" "$input/surface/NativeArrowTouchSurface.swift" \
 "$app/CityPracticeInputBinding.swift" "$app/CityPracticeFrameEvents.swift" "$app/CityPracticeSurface.swift" "$app/CityPracticeStageAdapter.swift"
xcrun --sdk iphoneos metal -fno-fast-math -c "$stock/CityStockTerrain.metal" -o "$tmp/terrain.air"
xcrun --sdk iphoneos metal -fno-fast-math -c "$palm/PalmMaterial.metal" -o "$tmp/palm.air"
xcrun --sdk iphoneos metal -c "$renderer/materials/ZxcMaterialShaders.metal" -o "$tmp/vehicle.air"
echo 'CITY_APP_ADAPTER_IOS_SDK_PASS actual UIKit/CAMetalLayer source typecheck and owner Metal shaders only; no app/runtime/physical device qualification'
