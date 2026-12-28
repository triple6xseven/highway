#!/bin/bash
# Canonical host source qualification, no app build, no GPU or remote write.
set -euo pipefail
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
root=$(CDPATH= cd -- "$here/../../../../.." && pwd);city="$here/../..";world="$city/world";physics="$city/../core/physics";renderer="$city/../renderer"
base=29473d20ed2750c58484ecb5a8b3bf25ab514bd0;stage=d1b5d893681cf73f8539649aab584f01f16df84d;camera=82b9c800ab085b9e467bcfa32a04463192c5dd03
[[ "$(uname -s)" == Linux && "$(uname -m)" == x86_64 && "$(node -p 'process.version')" == v24.24.0 ]]
[[ "$(git -C "$root" rev-parse "$base^{tree}")" == 511e5bff1c21c187bc18dc759f933127d02b411e && "$(git -C "$root" rev-parse "$stage^{tree}")" == 8fcd9ac7c5fd43a770e14d2383aa4b60313a3eb0 && "$(git -C "$root" rev-parse "$camera^{tree}")" == 2073d6edf646c405ac109ac19a10e7daed3b5794 ]]
git -C "$root" diff --quiet "$base" -- native/ios/city-lab/world native/ios/core/physics native/ios/renderer/NativeRendererMath.swift
# All owner bits used in the test are exact reviewed source; extract into a
# disposable directory, not into the runtime checkout or source tree.
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT HUP INT TERM;ulimit -c 0 || true
mkdir -p "$tmp/owner"
git -C "$root" archive "$stage" native/ios/city-lab/stage native/ios/city-lab/frame native/ios/city-lab/visual-replay native/ios/renderer/assets/contract/palm-pack native/ios/renderer/assets/contract/NativeAssetCatalog.swift | tar -xf - -C "$tmp/owner"
git -C "$root" archive "$camera" native/ios/city-lab/frame/chase-camera | tar -xf - -C "$tmp/owner"
copy="$tmp/owner/native/ios";frame="$copy/city-lab/frame";replay="$copy/city-lab/visual-replay";terrain="$frame/terrain";stock="$terrain/metal";palmPack="$copy/renderer/assets/contract/palm-pack";palm="$palmPack/metal";pose="$frame/vehicle-pose";draw="$frame/vehicle-draw";chase="$frame/chase-camera"
# Exact original source traces, including known unported TrafficPasses
# negative. Never obtain a simulated source state from a runtime owner.
node "$world/west-qualification/tests/export-west-archive.mjs" "$tmp/west.json"
node "$world/vehicle-session/tests/generate-session-oracle.mjs" "$tmp/west-source.json" --west
node "$here/generate-west-seam-view.mjs" "$tmp/west-source.json" "$tmp/west.json" "$tmp/seam-view.json"
node "$world/vehicle-session/tests/generate-session-oracle.mjs" "$tmp/legacy-source.json"
mkdir -p "$tmp/package/city/foliage";cp "$palmPack/Palm.native.bin" "$tmp/package/city/foliage/palm.native.bin"
sourceFiles=("$world/vehicle-street-response/CityStreetResponse.swift" "$world/vehicle-wall-response/CityGroundedWallResponse.swift" "$world/CityTileArchive.swift" "$world/contact/CityContact.swift" "$world/vehicle-support/CityVehicleSupport.swift"
 "$world/vehicle-motion/CityVehicleMotion.swift" "$world/vehicle-controls/CityVehicleControls.swift" "$world/vehicle-tyres/CityVehicleTyres.swift" "$world/vehicle-session/CityVehicleSession.swift"
 "$physics/math/PassReferenceTrig.swift" "$physics/integration/PassMotion.swift" "$physics/integration/PassMotionData.generated.swift"
 "$physics/assists/PassAssists.swift" "$physics/assists/PassAssistData.generated.swift" "$physics/PassDrivetrain.swift" "$physics/StockPassData.generated.swift" "$physics/TickClock.swift"
 "$physics/tires/PassTires.swift" "$physics/tires/StockPassTireData.generated.swift" "$physics/suspension/PassSuspension.swift" "$physics/suspension/PassSuspensionData.generated.swift"
 "$physics/session/GroundedPassSession.swift" "$physics/session/PassSessionData.generated.swift" "$physics/route/CanyonPassRoute.swift" "$physics/route/CanyonRouteData.generated.swift"
 "$physics/rail/CanyonRailContact.swift" "$physics/rail/StockRailData.generated.swift")
swift=${SWIFTC:-swiftc}
# Run the real unchanged X19 source gate first, on the same freshly generated
# archive and raw source witness used below. It compares all 494k+ fields.
"$swift" -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library "${sourceFiles[@]}" "$world/vehicle-session/tests/CityVehicleSessionChecks.swift" -o "$tmp/x19"
"$tmp/x19" "$tmp/west.json" "$tmp/west-source.json" --west "$world/fixtures/HeliosOrbitalTiles.json"
# Compose ONLY exact owner files in this host test build. No stage/runtime
# source edit, no production compile flag or Apple GPU assertion.
"$swift" -O -whole-module-optimization -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library \
 -D HIGHWAY_ASSET_CONTRACT_HOST_ONLY -D HIGHWAY_PALM_PACK_HOST_ONLY -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY \
 -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_STAGE_HOST_ONLY -D HIGHWAY_CITY_CHASE_HOST_ONLY \
 "${sourceFiles[@]}" "$renderer/NativeRendererMath.swift" "$pose/CityVehiclePose.swift" "$chase/CityChaseWorld.swift" "$chase/CityChaseCamera.swift" \
 "$copy/renderer/assets/contract/NativeAssetCatalog.swift" "$frame/CityFrameBinding.swift" "$terrain/CityTerrainPack.swift" "$palmPack/NativePalmPack.swift" "$palmPack/NativePalmInstance.swift" "$palm/NativePalmDrawContract.swift" "$replay/CityVisualReplay.swift" \
 "$stock/CityStockTerrainContract.swift" "$frame/composite-metal/CityCompositeAdmission.swift" "$draw/CityVehicleDrawContract.swift" "$copy/city-lab/stage/CityPracticeStage.swift" "$here/WestSeamQualification.swift" -o "$tmp/seam"
"$tmp/seam" "$tmp/west.json" "$tmp/west-source.json" "$tmp/seam-view.json" "$world/fixtures/HeliosOrbitalTiles.json" "$frame/fixtures/PalmPlacements.json" "$palmPack/palm-catalog.v1.json" "$tmp/package" "$terrain/fixtures" "$tmp/legacy-source.json"
# This branch intentionally never installs a stage, modifies owner code,
# admits extended world art or changes app source paths.
git -C "$root" diff --quiet "$base" -- native/ios/city-lab/world native/ios/core/physics native/ios/renderer/NativeRendererMath.swift
