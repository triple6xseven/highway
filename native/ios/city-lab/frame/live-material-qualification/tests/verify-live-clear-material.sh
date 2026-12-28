#!/bin/sh
# Independent untouched original source + genuinely accepted native presentation
# on canonical Linux. Apple mode is actual SDK source typecheck only; no sky,
# scene or GPU rendering is qualified by this pure material owner.
set -eu
mode=${1:---cpu-only};case "$mode" in --cpu-only|--four-tile-cpu-only|--four-tile-prepare|--ios-sdk) ;; *) exit 2;; esac
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
material="$here/..";frame="$material/..";city="$frame/..";world="$city/world";physics="$city/../core/physics";renderer="$city/../renderer";replay="$city/visual-replay";terrain="$frame/terrain";stock="$terrain/metal";contract="$renderer/assets/contract";pack="$contract/palm-pack";palm="$pack/metal";pose="$frame/vehicle-pose";draw="$frame/vehicle-draw";chase="$frame/chase-camera";composite="$frame/composite-metal"
prepared=${2:-};tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT HUP INT TERM;ulimit -c 0 || true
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
if [ "$mode" != --ios-sdk ];then
 test "$(uname -s)" = Linux;test "$(uname -m)" = x86_64;test "$(node -p 'process.version')" = v24.24.0
 node "$world/vehicle-session/tests/generate-session-oracle.mjs" "$tmp/session.json"
 node "$pose/tests/generate-pose-oracle.mjs" "$tmp/session.json" "$tmp/pose.json"
 node "$chase/tests/generate-chase-oracle.mjs" "$tmp/session.json" "$tmp/pose.json" "$tmp/chase.json"
 node "$composite/tests/generate-shared-chase-oracle.mjs" "$tmp/session.json" "$tmp/pose.json" "$tmp/chase.json" "$tmp/legacy.json"
 node "$here/generate-live-material-oracle.mjs" "$tmp/session.json" "$tmp/chase.json" "$tmp/material.json" "$tmp/legacy.json"
 if [ "$mode" != --cpu-only ];then
   node "$here/extend-four-tile-session.mjs" "$tmp/session.json" "$tmp/extended-session.json"
   node "$pose/tests/generate-pose-oracle.mjs" "$tmp/extended-session.json" "$tmp/extended-pose.json"
   node "$chase/tests/generate-chase-oracle.mjs" "$tmp/extended-session.json" "$tmp/extended-pose.json" "$tmp/extended-chase.json"
   node "$composite/tests/generate-shared-chase-oracle.mjs" "$tmp/extended-session.json" "$tmp/extended-pose.json" "$tmp/extended-chase.json" "$tmp/extended-legacy.json"
   node "$here/generate-live-material-oracle.mjs" "$tmp/extended-session.json" "$tmp/extended-chase.json" "$tmp/extended-material.json" "$tmp/extended-legacy.json" --four-tile
 fi
 node "$replay/tests/replay-source-oracle.mjs" "$tmp/replay.json"
 node "$frame/tests/palm-source-witness.mjs" --check
 node "$terrain/tests/source-terrain.mjs" --check "$tmp/terrain.json"
 node "$stock/translate-stock.mjs" --check
 node "$stock/tests/stock-source-oracle.mjs" "$tmp/textures" "$tmp/stock.json"
 mkdir -p "$tmp/package/city/foliage";cp "$pack/Palm.native.bin" "$tmp/package/city/foliage/palm.native.bin"
 swiftc -O -whole-module-optimization -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library -D HIGHWAY_ASSET_CONTRACT_HOST_ONLY -D HIGHWAY_PALM_PACK_HOST_ONLY -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_CHASE_HOST_ONLY -D HIGHWAY_CITY_CHASE_VIEW -D HIGHWAY_CITY_LIVE_MATERIAL_HOST_ONLY "$@" "$stock/tests/StockTerrainFixture.swift" "$composite/tests/CompositeFixture.swift" "$material/CityLiveClearMaterial.swift" "$here/CityLiveClearMaterialChecks.swift" -o "$tmp/host"
 runHost(){ "$tmp/host" "$world/fixtures/HeliosOrbitalTiles.json" "$frame/fixtures/PalmPlacements.json" "$pack/palm-catalog.v1.json" "$tmp/package" "$terrain/fixtures" "$tmp/textures" "$tmp/replay.json" "$tmp/stock.json" "$1"; }
 runHost "$tmp/material.json"
 if [ "$mode" != --cpu-only ];then runHost "$tmp/extended-material.json";fi
 if [ "$mode" = --four-tile-prepare ];then
   test -n "$prepared";mkdir -p "$prepared";test -z "$(ls -A "$prepared")"
   node "$here/four-tile-shader-oracle.mjs" "$tmp/extended-material.json" "$prepared/clear-four-tile.json" "$prepared/four-tile-probe.metal"
   cp "$tmp/stock.json" "$prepared/";cp -R "$tmp/textures" "$prepared/textures"
   sh "$here/verify-four-tile-shader.sh" --cpu-only "$prepared"
   echo 'CITY_FOUR_TILE_CLEAR_PREPARED exact synthetic source receipts for real Apple GPU, no graphics claim'
 fi
else
 sdk=$(xcrun --sdk iphoneos --show-sdk-path)
 xcrun --sdk iphoneos swiftc -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library -D HIGHWAY_CITY_CHASE_VIEW -typecheck -target arm64-apple-ios16.0 -sdk "$sdk" "$@" "$material/CityLiveClearMaterial.swift"
 echo 'CITY_LIVE_CLEAR_MATERIAL_IOS_SDK_PASS actual Apple source typecheck, no sky or GPU claim'
fi
