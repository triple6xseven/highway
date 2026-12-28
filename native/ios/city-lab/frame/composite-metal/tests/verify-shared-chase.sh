#!/bin/sh
# Portable original source parity; Apple compilation is a separate real gate.
set -eu
mode=${1:---cpu-only};case "$mode" in --cpu-only|--ios-sdk) ;; *) exit 2;; esac
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
composite="$here/..";frame="$composite/..";city="$frame/..";world="$city/world";physics="$city/../core/physics";renderer="$city/../renderer";replay="$city/visual-replay";terrain="$frame/terrain";stock="$terrain/metal";contract="$renderer/assets/contract";pack="$contract/palm-pack";palm="$pack/metal";pose="$frame/vehicle-pose";draw="$frame/vehicle-draw";chase="$frame/chase-camera"
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT HUP INT TERM;ulimit -c 0 || true
set -- "$world/CityTileArchive.swift" "$world/contact/CityContact.swift" "$world/vehicle-support/CityVehicleSupport.swift" \
 "$world/vehicle-motion/CityVehicleMotion.swift" "$world/vehicle-controls/CityVehicleControls.swift" "$world/vehicle-tyres/CityVehicleTyres.swift" \
 "$physics/math/PassReferenceTrig.swift" "$physics/integration/PassMotion.swift" "$physics/integration/PassMotionData.generated.swift" \
 "$physics/assists/PassAssists.swift" "$physics/assists/PassAssistData.generated.swift" "$physics/PassDrivetrain.swift" "$physics/StockPassData.generated.swift" "$physics/TickClock.swift" \
 "$physics/tires/PassTires.swift" "$physics/tires/StockPassTireData.generated.swift" "$physics/suspension/PassSuspension.swift" "$physics/suspension/PassSuspensionData.generated.swift" \
 "$physics/session/GroundedPassSession.swift" "$physics/session/PassSessionData.generated.swift" "$physics/route/CanyonPassRoute.swift" "$physics/route/CanyonRouteData.generated.swift" \
 "$world/vehicle-recover-transition/CityRecoverTransition.swift" "$world/vehicle-checkpoint/CityCheckpoint.swift" \
 "$world/vehicle-green-start/CityGreenStart.swift" "$world/vehicle-traffic-qualification/CityTrafficRegistry.swift" "$world/vehicle-traffic-qualification/CityTrafficResponse.swift" \
 "$world/vehicle-street-response/CityStreetResponse.swift" \
 "$physics/rail/CanyonRailContact.swift" "$physics/rail/StockRailData.generated.swift" "$world/vehicle-session/CityVehicleSession.swift" "$renderer/NativeRendererMath.swift" "$pose/CityVehiclePose.swift" "$world/vehicle-wall-response/CityGroundedWallResponse.swift" \
 "$contract/NativeAssetCatalog.swift" "$frame/CityFrameBinding.swift" "$terrain/CityTerrainPack.swift" "$pack/NativePalmPack.swift" "$pack/NativePalmInstance.swift" "$palm/NativePalmDrawContract.swift" "$replay/CityVisualReplay.swift" "$stock/CityStockTerrainContract.swift" "$composite/CityCompositeAdmission.swift" "$draw/CityVehicleDrawContract.swift" "$chase/CityChaseWorld.swift" "$chase/CityChaseCamera.swift" "$composite/CitySharedChaseView.swift"
if [ "$mode" = --cpu-only ];then
 node "$world/vehicle-session/tests/generate-session-oracle.mjs" "$tmp/session.json"
 node "$pose/tests/generate-pose-oracle.mjs" "$tmp/session.json" "$tmp/pose.json"
 node "$chase/tests/generate-chase-oracle.mjs" "$tmp/session.json" "$tmp/pose.json" "$tmp/chase.json"
 node "$here/generate-shared-chase-oracle.mjs" "$tmp/session.json" "$tmp/pose.json" "$tmp/chase.json" "$tmp/shared.json"
 node "$replay/tests/replay-source-oracle.mjs" "$tmp/replay.json"
 node "$frame/tests/palm-source-witness.mjs" --check
 node "$terrain/tests/source-terrain.mjs" --check "$tmp/terrain.json"
 node "$stock/translate-stock.mjs" --check
 node "$stock/tests/stock-source-oracle.mjs" "$tmp/textures" "$tmp/stock.json"
 mkdir -p "$tmp/package/city/foliage";cp "$pack/Palm.native.bin" "$tmp/package/city/foliage/palm.native.bin"
 swiftc -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library -D HIGHWAY_ASSET_CONTRACT_HOST_ONLY -D HIGHWAY_PALM_PACK_HOST_ONLY -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_CHASE_HOST_ONLY -D HIGHWAY_CITY_CHASE_VIEW "$@" "$stock/tests/StockTerrainFixture.swift" "$here/CompositeFixture.swift" "$here/SharedChaseHostChecks.swift" -o "$tmp/host"
 "$tmp/host" "$world/fixtures/HeliosOrbitalTiles.json" "$frame/fixtures/PalmPlacements.json" "$pack/palm-catalog.v1.json" "$tmp/package" "$terrain/fixtures" "$tmp/textures" "$tmp/replay.json" "$tmp/stock.json" "$tmp/shared.json"
else
 sdk=$(xcrun --sdk iphoneos --show-sdk-path)
 xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -D HIGHWAY_CITY_CHASE_VIEW -typecheck -target arm64-apple-ios16.0 -sdk "$sdk" "$@" "$stock/NativeCityStockTerrainMetal.swift" "$palm/NativePalmMetal.swift" "$composite/NativeCityCompositeMetal.swift" "$renderer/materials/ZxcMaterialResource.swift" "$renderer/materials/ZxcMaterialMetal.swift" "$draw/NativeCityVehicleDraw.swift"
 xcrun --sdk iphoneos metal -fno-fast-math -c "$stock/CityStockTerrain.metal" -o "$tmp/terrain-ios.air"
 xcrun --sdk iphoneos metal -fno-fast-math -c "$palm/PalmMaterial.metal" -o "$tmp/palm-ios.air"
 xcrun --sdk iphoneos metal -c "$renderer/materials/ZxcMaterialShaders.metal" -o "$tmp/vehicle-ios.air"
 echo 'CITY_SHARED_CHASE_IOS_SDK_PASS actual Apple compilation, no GPU/app claim'
fi
