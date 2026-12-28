#!/bin/bash
# Actual original source/host integration; separate Apple SDK typecheck.
set -euo pipefail
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
stage="$here/..";city="$stage/..";world="$city/world";frame="$city/frame";replay="$city/visual-replay";terrain="$frame/terrain";stock="$terrain/metal";composite="$frame/composite-metal"
physics="$city/../core/physics";renderer="$city/../renderer";assets="$renderer/assets/contract";pack="$assets/palm-pack";palm="$pack/metal";pose="$frame/vehicle-pose";draw="$frame/vehicle-draw"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT HUP INT TERM;ulimit -c 0 || true
mode=${1:---host};case "$mode" in --host|--negative-controls|--pose-negative-controls|--draw-negative-controls|--ios-sdk|--metal) ;; *) exit 2;; esac
swift=${SWIFTC:-swiftc}
sourceFiles=("$world/vehicle-wall-response/CityGroundedWallResponse.swift" "$world/CityTileArchive.swift" "$world/contact/CityContact.swift" "$world/vehicle-support/CityVehicleSupport.swift"
 "$world/vehicle-motion/CityVehicleMotion.swift" "$world/vehicle-controls/CityVehicleControls.swift" "$world/vehicle-tyres/CityVehicleTyres.swift"
 "$world/vehicle-session/CityVehicleSession.swift" "$physics/math/PassReferenceTrig.swift" "$physics/integration/PassMotion.swift" "$physics/integration/PassMotionData.generated.swift"
 "$physics/assists/PassAssists.swift" "$physics/assists/PassAssistData.generated.swift" "$physics/PassDrivetrain.swift" "$physics/StockPassData.generated.swift" "$physics/TickClock.swift"
 "$physics/tires/PassTires.swift" "$physics/tires/StockPassTireData.generated.swift" "$physics/suspension/PassSuspension.swift" "$physics/suspension/PassSuspensionData.generated.swift"
 "$physics/session/GroundedPassSession.swift" "$physics/session/PassSessionData.generated.swift" "$physics/route/CanyonPassRoute.swift" "$physics/route/CanyonRouteData.generated.swift"
 "$physics/rail/CanyonRailContact.swift" "$physics/rail/StockRailData.generated.swift" "$renderer/NativeRendererMath.swift" "$pose/CityVehiclePose.swift")
visualFiles=("$assets/NativeAssetCatalog.swift" "$frame/CityFrameBinding.swift" "$terrain/CityTerrainPack.swift"
 "$pack/NativePalmPack.swift" "$pack/NativePalmInstance.swift" "$palm/NativePalmDrawContract.swift" "$replay/CityVisualReplay.swift"
 "$stock/CityStockTerrainContract.swift" "$composite/CityCompositeAdmission.swift" "$draw/CityVehicleDrawContract.swift")
metalFiles=("$stock/NativeCityStockTerrainMetal.swift" "$palm/NativePalmMetal.swift" "$composite/NativeCityCompositeMetal.swift"
 "$renderer/materials/ZxcMaterialResource.swift" "$renderer/materials/ZxcMaterialMetal.swift" "$draw/NativeCityVehicleDraw.swift")
if [[ "$mode" == --ios-sdk ]]; then
    sdk=$(xcrun --sdk iphoneos --show-sdk-path)
    xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios16.0 -sdk "$sdk" -module-cache-path "$tmp/iosmodules" \
      -D HIGHWAY_CITY_STAGE_METAL "${sourceFiles[@]}" "${visualFiles[@]}" "$stage/CityPracticeStage.swift" \
      "${metalFiles[@]}"
    xcrun --sdk iphoneos metal -fno-fast-math -c "$stock/CityStockTerrain.metal" -o "$tmp/terrain-ios.air"
    xcrun --sdk iphoneos metal -fno-fast-math -c "$palm/PalmMaterial.metal" -o "$tmp/palm-ios.air"
    xcrun --sdk iphoneos metal -c "$renderer/materials/ZxcMaterialShaders.metal" -o "$tmp/vehicle-ios.air"
    echo 'CITY_STAGE_IOS_SDK_PASS actual Apple source typecheck only; no app or GPU execution'
    exit 0
fi
if [[ "$mode" == --metal ]];then
    # Actual Mac Metal only: normal .platform/no-wall stage path, no tower
    # numerical claims. Compile the exact existing three owner shaders.
    [[ "$(uname -s)" == Darwin ]]
    node "$frame/tests/palm-source-witness.mjs" --check
    node "$terrain/tests/source-terrain.mjs" --check "$tmp/terrain.json"
    node "$stock/tests/stock-source-oracle.mjs" "$tmp/textures" "$tmp/stock.json"
    mkdir -p "$tmp/package/city/foliage";cp "$pack/Palm.native.bin" "$tmp/package/city/foliage/palm.native.bin"
    "$swift" -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library \
      -D HIGHWAY_CITY_STAGE_METAL -D HIGHWAY_CITY_STAGE_METAL_TEST \
      "${sourceFiles[@]}" "${visualFiles[@]}" "${metalFiles[@]}" "$stock/tests/StockTerrainFixture.swift" "$stage/CityPracticeStage.swift" "$here/CityStageMetalChecks.swift" -o "$tmp/metal"
    xcrun --sdk macosx metal -fno-fast-math -c "$stock/CityStockTerrain.metal" -o "$tmp/terrain.air"
    xcrun --sdk macosx metal -fno-fast-math -c "$palm/PalmMaterial.metal" -o "$tmp/palm.air"
    xcrun --sdk macosx metal -c "$renderer/materials/ZxcMaterialShaders.metal" -o "$tmp/vehicle.air"
    for component in terrain palm vehicle;do xcrun --sdk macosx metallib "$tmp/$component.air" -o "$tmp/$component.metallib";done
    "$tmp/metal" "$world/fixtures/HeliosOrbitalTiles.json" "$frame/fixtures/PalmPlacements.json" "$pack/palm-catalog.v1.json" "$tmp/package" "$terrain/fixtures" "$tmp/textures" "$tmp/stock.json" "$renderer/assets/ZxcMobile.json" "$renderer/assets/materials/ZxcMobile.materials.json" "$tmp/terrain.metallib" "$tmp/palm.metallib" "$tmp/vehicle.metallib"
    exit 0
fi
# Only this canonical host has qualified the x15 tower numerical parity.
# Apple mode above remains actual SDK typecheck, NOT tower physics admission.
[[ "$(uname -s)" == Linux && "$(uname -m)" == x86_64 && "$(node -p 'process.version')" == v24.24.0 ]]
# Reuse untouched, full original JS source tapes and real terrain material.
# JS is exclusively an independent build/test oracle, never app runtime.
node "$world/vehicle-session/tests/generate-session-oracle.mjs" "$tmp/session.json"
node "$world/vehicle-session/tests/generate-session-oracle.mjs" "$tmp/tower.json" --tower
# Original reduced-motion no-wall pose only, not tower-contact rendering.
node "$pose/tests/generate-pose-oracle.mjs" "$tmp/session.json" "$tmp/pose.json"
node "$draw/tests/generate-draw-oracle.mjs" "$tmp/pose.json" "$tmp/draw.json"
node "$frame/tests/palm-source-witness.mjs" --check
node "$terrain/tests/source-terrain.mjs" --check "$tmp/terrain.json"
node "$stock/tests/stock-source-oracle.mjs" "$tmp/textures" "$tmp/stock.json"
mkdir -p "$tmp/package/city/foliage";cp "$pack/Palm.native.bin" "$tmp/package/city/foliage/palm.native.bin"
# Actual x15 entry point on this same composition, both independent
# original no-wall x13 and explicit canonical tower source tapes.
"$swift" -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library "${sourceFiles[@]}" "$world/vehicle-session/tests/CityVehicleSessionChecks.swift" -o "$tmp/session-checks"
"$tmp/session-checks" "$world/fixtures/HeliosOrbitalTiles.json" "$tmp/session.json"
"$tmp/session-checks" "$world/fixtures/HeliosOrbitalTiles.json" "$tmp/tower.json" --tower
# The separately reviewed pose owner's actual entry point, unmodified.
"$swift" -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library "${sourceFiles[@]}" "$pose/tests/VehiclePoseChecks.swift" -o "$tmp/pose-checks"
"$tmp/pose-checks" "$world/fixtures/HeliosOrbitalTiles.json" "$tmp/pose.json"
"$swift" -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library "${sourceFiles[@]}" "$draw/CityVehicleDrawContract.swift" "$draw/tests/VehicleDrawHostChecks.swift" -o "$tmp/draw-checks"
"$tmp/draw-checks" "$world/fixtures/HeliosOrbitalTiles.json" "$tmp/draw.json"
compile() {
    "$swift" -O -whole-module-optimization -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library \
      -D HIGHWAY_ASSET_CONTRACT_HOST_ONLY -D HIGHWAY_PALM_PACK_HOST_ONLY -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY \
      -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_STAGE_HOST_ONLY \
      "${sourceFiles[@]}" "${visualFiles[@]}" "$stock/tests/StockTerrainFixture.swift" "$2" "$here/CityStageChecks.swift" -o "$1"
}
run() {
    "$1" "$world/fixtures/HeliosOrbitalTiles.json" "$frame/fixtures/PalmPlacements.json" "$pack/palm-catalog.v1.json" "$tmp/package" "$terrain/fixtures" "$tmp/session.json" "$tmp/stock.json" "$tmp/textures" "$tmp/tower.json" "$tmp/draw.json"
}
compile "$tmp/checks" "$stage/CityPracticeStage.swift"
run "$tmp/checks"
if [[ "$mode" == --negative-controls || "$mode" == --pose-negative-controls || "$mode" == --draw-negative-controls ]];then
    mutate() {
        local name="$1" edit="$2" witness="$3"
        sed "$edit" "$stage/CityPracticeStage.swift" >"$tmp/$name.swift"
        ! cmp -s "$tmp/$name.swift" "$stage/CityPracticeStage.swift"
        compile "$tmp/$name" "$tmp/$name.swift"
        if run "$tmp/$name" >"$tmp/$name.log" 2>&1;then echo "Unexpected mutant green: $name" >&2;exit 1;fi
        if ! grep -Fq "$witness" "$tmp/$name.log";then
            echo "Mutant $name failed via unexpected predicate:" >&2
            head -8 "$tmp/$name.log" >&2
            exit 1
        fi
        echo "CITY_STAGE_MUTANT_REJECTED $name: $witness"
    }
    if [[ "$mode" == --negative-controls ]];then
    mutate oldInput 's/phase == .running \&\& run==request \&\& !acceptingFrame/phase == .running \&\& !acceptingFrame/' 'stale old run must not accept input'
    mutate oldFrame 's/frame.epoch==epoch,frame.readout==readout/true/' 'old refusal frame not accepted after restart'
    mutate noGap 's/seconds<=Self.maxCallbackGap/seconds<=0.5/;s/(0...Self.maxTicksPerCallback).contains(due)/(0...60).contains(due)/' 'long callback must freeze without catch-up'
    mutate noSourceDigest 's/try digest(bytes)==sha/true/' 'unexpected admission same-length changed original placement'
    mutate wrongHeading 's/heading:b.azimuth)/heading:b.azimuth+0.01)/g' 'actual frame must use committed body pose'
    mutate droppedTowerPolicy 's/referenceTrig:trig,wallPolicy:wallPolicy/referenceTrig:trig,wallPolicy:.refuseBroadPhase/g' 'tower stage actual full state'
    mutate wrongWallPose '/let pose=CityFramePose(tick:UInt64/s/x:b.x,y:/x:b.x+(current.snapshot.wallStrike == nil ? 0 : 0.01),y:/' 'same-tick wall frame carries corrected native pose/curb/selected floor'
    fi
    if [[ "$mode" != --draw-negative-controls ]];then
    # Compile actual stage mutations against the exact same independent pose
    # and physical source witnesses. No mocked generation or input state.
    mutate vehicleDisplayCadence 's/displaySeconds:displaySeconds,resetView:resetView/displaySeconds:0,resetView:resetView/' 'source vehicle scalar error'
    mutate vehiclePhaseLoss 's/do{try owner.invalidateFrame()}/do{try owner.retire();vehiclePose=try CityVehiclePoseBinding(session:session,lease:session.lease)}/' 'source vehicle scalar error'
    mutate vehicleGeneration '/let accepted:T??=try owner.withAccepted(frame.model){actual in/,/return accepted ?? nil/{s/let accepted:T??=try owner.withAccepted(frame.model){actual in/let accepted:T??=try { (actual:CityVehiclePoseFrame) -> T? in/;s/^            }$/            }(frame.model)/;}' 'stale vehicle generation after new presentation sample, including same tick'
    mutate normalMotionLeak 's/guard frame.reducedMotion,wallPolicy == .refuseBroadPhase else/guard wallPolicy == .refuseBroadPhase else/' 'unexpected vehicle pose admission unsupported normal-motion'
    mutate towerVehicleLeak 's/let vehicle=wallPolicy == .refuseBroadPhase ? try CityVehiclePoseBinding(session:session,lease:session.lease):nil/let vehicle=try CityVehiclePoseBinding(session:session,lease:session.lease)/;s/guard frame.reducedMotion,wallPolicy == .refuseBroadPhase else/guard frame.reducedMotion else/' 'unexpected vehicle pose admission tower pre-contact vehicle'
    fi
    if [[ "$mode" == --draw-negative-controls ]];then
    mutate wrongDrawView 's/reference:\.sectorOverhead,width:width,height:height){draw in/reference:.detailWitness,width:width,height:height){draw in/' 'incompatibleDrawView'
    mutate staleDrawGeneration '/private func withBoundVehicleScene/,/private static func checkView/{s/guard try owner.withAccepted(frame.model,{\$0.snapshot==frame.readout.snapshot})==true else/guard frame.model.snapshot==frame.readout.snapshot else/;}' 'stale stage draw inspected view or materials'
    fi
fi
# New lab does not activate any package/app/source target.
root=$(CDPATH= cd -- "$stage/../../../.." && pwd)
for f in "$root"/native/ios/HighwayNative{,Practice,PracticeUITest}.xcodeproj/project.pbxproj; do
    ! grep -q 'city-lab/stage/' "$f"
done
