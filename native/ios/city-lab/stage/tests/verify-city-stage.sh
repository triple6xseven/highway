#!/bin/bash
# Actual original source/host integration; separate Apple SDK typecheck.
set -euo pipefail
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
stage="$here/..";city="$stage/..";world="$city/world";frame="$city/frame";replay="$city/visual-replay";terrain="$frame/terrain";stock="$terrain/metal";composite="$frame/composite-metal"
physics="$city/../core/physics";renderer="$city/../renderer";assets="$renderer/assets/contract";pack="$assets/palm-pack";palm="$pack/metal";pose="$frame/vehicle-pose";draw="$frame/vehicle-draw";chase="$frame/chase-camera"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT HUP INT TERM;ulimit -c 0 || true
mode=${1:---host};case "$mode" in --host|--negative-controls|--pose-negative-controls|--draw-negative-controls|--chase-host|--chase-negative-controls|--drawable-host|--drawable-negative-controls|--live-host|--live-negative-controls|--four-tile-live-host|--four-tile-live-negative-controls|--qualified-recover-host|--qualified-recover-negative-controls|--ios-sdk|--metal|--chase-metal|--drawable-metal) ;; *) exit 2;; esac
swift=${SWIFTC:-swiftc}
sourceFiles=("$world/vehicle-recover-transition/CityRecoverTransition.swift" "$world/vehicle-checkpoint/CityCheckpoint.swift"
 "$world/vehicle-green-start/CityGreenStart.swift" "$world/vehicle-traffic-qualification/CityTrafficRegistry.swift" "$world/vehicle-traffic-qualification/CityTrafficResponse.swift"
 "$world/vehicle-street-response/CityStreetResponse.swift" "$world/vehicle-wall-response/CityGroundedWallResponse.swift" "$world/CityTileArchive.swift" "$world/contact/CityContact.swift" "$world/vehicle-support/CityVehicleSupport.swift"
 "$world/vehicle-motion/CityVehicleMotion.swift" "$world/vehicle-controls/CityVehicleControls.swift" "$world/vehicle-tyres/CityVehicleTyres.swift"
 "$world/vehicle-session/CityVehicleSession.swift" "$physics/math/PassReferenceTrig.swift" "$physics/integration/PassMotion.swift" "$physics/integration/PassMotionData.generated.swift"
 "$physics/assists/PassAssists.swift" "$physics/assists/PassAssistData.generated.swift" "$physics/PassDrivetrain.swift" "$physics/StockPassData.generated.swift" "$physics/TickClock.swift"
 "$physics/tires/PassTires.swift" "$physics/tires/StockPassTireData.generated.swift" "$physics/suspension/PassSuspension.swift" "$physics/suspension/PassSuspensionData.generated.swift"
 "$physics/session/GroundedPassSession.swift" "$physics/session/PassSessionData.generated.swift" "$physics/route/CanyonPassRoute.swift" "$physics/route/CanyonRouteData.generated.swift"
 "$physics/rail/CanyonRailContact.swift" "$physics/rail/StockRailData.generated.swift" "$renderer/NativeRendererMath.swift" "$pose/CityVehiclePose.swift")
visualFiles=("$assets/NativeAssetCatalog.swift" "$frame/CityFrameBinding.swift" "$terrain/CityTerrainPack.swift"
 "$pack/NativePalmPack.swift" "$pack/NativePalmInstance.swift" "$palm/NativePalmDrawContract.swift" "$replay/CityVisualReplay.swift"
 "$stock/CityStockTerrainContract.swift" "$composite/CityCompositeAdmission.swift" "$draw/CityVehicleDrawContract.swift")
input="$city/../platform/input"
# Actual unchanged platform reducer and identity transport, test-only.
inputFiles=("$input/LandscapeArrowInput.swift" "$input/LandscapeArrowData.generated.swift" "$input/surface/ArrowTouchDispatch.swift" "$here/CityStageTouchFixture.swift")
liveMaterial="$frame/live-material-qualification"
chaseFiles=("$chase/CityChaseWorld.swift" "$chase/CityChaseCamera.swift" "$composite/CitySharedChaseView.swift" "$liveMaterial/CityLiveClearMaterial.swift")
metalFiles=("$stock/NativeCityStockTerrainMetal.swift" "$palm/NativePalmMetal.swift" "$composite/NativeCityCompositeMetal.swift"
 "$renderer/materials/ZxcMaterialResource.swift" "$renderer/materials/ZxcMaterialMetal.swift" "$draw/NativeCityVehicleDraw.swift")
if [[ "$mode" == --qualified-recover-host || "$mode" == --qualified-recover-negative-controls ]];then
    # Consume the exact X25 Linux-produced canonical evidence, on Linux or
    # actual Darwin. No Apple regeneration or substituted source controls.
    [[ $# == 3 ]]; bundle=$(CDPATH= cd -- "$2" && pwd); authority=$3
    # Separate actual X26 source oracle, not included in the X25 bundle.
    python3 - "$authority" <<'PY_GATE'
import hashlib,pathlib,sys
p=pathlib.Path(sys.argv[1])
if p.is_symlink() or not p.is_file() or p.stat().st_size != 2944919 or hashlib.sha256(p.read_bytes()).hexdigest() != '1c834ed255f2042715a00be41d157e0b865a468bf4fe98de38588517e1a8474b':
    raise SystemExit('invalid exact X26 authority source fixture')
PY_GATE
    python3 "$world/platform-qualification/qualify.py" verify-bundle "$bundle"
    mkdir -p "$tmp/package/city/foliage";cp "$pack/Palm.native.bin" "$tmp/package/city/foliage/palm.native.bin"
    if [[ "$(uname -s)" == Darwin ]];then swift=$(xcrun --sdk macosx -f swiftc);elif [[ "$(uname -s)" != Linux || "$(uname -m)" != x86_64 ]];then exit 2;fi
    compileQualified() {
        "$swift" -O -whole-module-optimization -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library \
          -D HIGHWAY_ASSET_CONTRACT_HOST_ONLY -D HIGHWAY_PALM_PACK_HOST_ONLY -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY \
          -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_STAGE_HOST_ONLY -D HIGHWAY_CITY_CHASE_VIEW -D HIGHWAY_CITY_CHASE_HOST_ONLY \
          "${sourceFiles[@]}" "${visualFiles[@]}" "${chaseFiles[@]}" "$2" "$here/CityStageQualifiedRecoveryChecks.swift" -o "$1"
    }
    runQualified() {
        "$1" "$bundle/terrain-legacy.json" "$bundle/terrain-west.json" "$bundle/traffic-registry.json" "$bundle/oracle-recover.json" \
          "$frame/fixtures/PalmPlacements.json" "$pack/palm-catalog.v1.json" "$tmp/package" "$terrain/fixtures" "$authority"
    }
    compileQualified "$tmp/recovery" "$stage/CityPracticeStage.swift"
    runQualified "$tmp/recovery"
    if [[ "$mode" == --qualified-recover-negative-controls ]];then
        mutateQualified() {
            name=$1;edit=$2;witness=$3
            sed "$edit" "$stage/CityPracticeStage.swift" >"$tmp/$name.swift"; ! cmp -s "$stage/CityPracticeStage.swift" "$tmp/$name.swift"
            compileQualified "$tmp/$name" "$tmp/$name.swift"
            if runQualified "$tmp/$name" >"$tmp/$name.log" 2>&1;then echo "Unexpected qualified recovery mutant green: $name" >&2;exit 1;fi
            grep -Fq "$witness" "$tmp/$name.log" || { cat "$tmp/$name.log" >&2;exit 1; }
            echo "CITY_STAGE_QUALIFIED_RECOVERY_MUTANT_REJECTED $name: $witness"
        }
        mutateQualified missingWestAdmission 's/if wanted != session.tileIDs/if false/' 'actual physical residency'
        mutateQualified missingRunCut 's/freeze(.paused(.recovered))/invalidateStageFrame()/' 'Recover must pause and revoke run'
        mutateQualified legacyVisualLeak 's/return .unavailableAdvancedDynamics/return .qualifiedFourTile/' 'advanced has no qualified visible frame'
    fi
    exit 0
fi
if [[ "$mode" == --ios-sdk ]]; then
    sdk=$(xcrun --sdk iphoneos --show-sdk-path)
    xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios16.0 -sdk "$sdk" -module-cache-path "$tmp/iosmodules" \
      -D HIGHWAY_CITY_STAGE_METAL -D HIGHWAY_CITY_CHASE_VIEW "${sourceFiles[@]}" "${visualFiles[@]}" "${chaseFiles[@]}" "$stage/CityPracticeStage.swift" \
      "${metalFiles[@]}"
    xcrun --sdk iphoneos metal -fno-fast-math -c "$stock/CityStockTerrain.metal" -o "$tmp/terrain-ios.air"
    xcrun --sdk iphoneos metal -fno-fast-math -c "$palm/PalmMaterial.metal" -o "$tmp/palm-ios.air"
    xcrun --sdk iphoneos metal -c "$renderer/materials/ZxcMaterialShaders.metal" -o "$tmp/vehicle-ios.air"
    echo 'CITY_STAGE_IOS_SDK_PASS actual Apple source typecheck only; no app or GPU execution'
    exit 0
fi
if [[ "$mode" == --metal || "$mode" == --chase-metal || "$mode" == --drawable-metal ]];then
    # Actual Mac Metal only: normal .platform/no-wall stage path, no tower
    # numerical claims. Compile the exact existing three owner shaders.
    [[ "$(uname -s)" == Darwin ]]
    node "$frame/tests/palm-source-witness.mjs" --check
    node "$terrain/tests/source-terrain.mjs" --check "$tmp/terrain.json"
    node "$stock/tests/stock-source-oracle.mjs" "$tmp/textures" "$tmp/stock.json"
    mkdir -p "$tmp/package/city/foliage";cp "$pack/Palm.native.bin" "$tmp/package/city/foliage/palm.native.bin"
    if [[ "$mode" == --chase-metal || "$mode" == --drawable-metal ]];then
        node "$world/vehicle-session/tests/generate-session-oracle.mjs" "$tmp/session.json"
        node "$pose/tests/generate-pose-oracle.mjs" "$tmp/session.json" "$tmp/pose.json"
        node "$chase/tests/generate-chase-oracle.mjs" "$tmp/session.json" "$tmp/pose.json" "$tmp/chase.json"
        node "$composite/tests/generate-shared-chase-oracle.mjs" "$tmp/session.json" "$tmp/pose.json" "$tmp/chase.json" "$tmp/shared.json"
        if [[ "$mode" == --drawable-metal ]];then
            "$swift" -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library \
              -D HIGHWAY_CITY_STAGE_METAL -D HIGHWAY_CITY_STAGE_METAL_TEST -D HIGHWAY_CITY_CHASE_VIEW \
              "${sourceFiles[@]}" "${visualFiles[@]}" "${chaseFiles[@]}" "${metalFiles[@]}" "${inputFiles[@]}" "$stock/tests/StockTerrainFixture.swift" "$stage/CityPracticeStage.swift" "$here/CityStageDrawableChecks.swift" -o "$tmp/metal"
        else
            "$swift" -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library \
              -D HIGHWAY_CITY_STAGE_METAL -D HIGHWAY_CITY_STAGE_METAL_TEST -D HIGHWAY_CITY_CHASE_VIEW \
              "${sourceFiles[@]}" "${visualFiles[@]}" "${chaseFiles[@]}" "${metalFiles[@]}" "$stock/tests/StockTerrainFixture.swift" "$stage/CityPracticeStage.swift" "$here/CityStageChaseMetalChecks.swift" -o "$tmp/metal"
        fi
    else
        # Keep the existing fixed-only Mac compile exactly separate. Apple's
        # stock Bash 3.2 + nounset must not expand optional empty flag arrays.
        "$swift" -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library \
          -D HIGHWAY_CITY_STAGE_METAL -D HIGHWAY_CITY_STAGE_METAL_TEST \
          "${sourceFiles[@]}" "${visualFiles[@]}" "${metalFiles[@]}" "$stock/tests/StockTerrainFixture.swift" "$stage/CityPracticeStage.swift" "$here/CityStageMetalChecks.swift" -o "$tmp/metal"
    fi
    xcrun --sdk macosx metal -fno-fast-math -c "$stock/CityStockTerrain.metal" -o "$tmp/terrain.air"
    xcrun --sdk macosx metal -fno-fast-math -c "$palm/PalmMaterial.metal" -o "$tmp/palm.air"
    xcrun --sdk macosx metal -c "$renderer/materials/ZxcMaterialShaders.metal" -o "$tmp/vehicle.air"
    for component in terrain palm vehicle;do xcrun --sdk macosx metallib "$tmp/$component.air" -o "$tmp/$component.metallib";done
    metalArgs=("$world/fixtures/HeliosOrbitalTiles.json" "$frame/fixtures/PalmPlacements.json" "$pack/palm-catalog.v1.json" "$tmp/package" "$terrain/fixtures" "$tmp/textures" "$tmp/stock.json" "$renderer/assets/ZxcMobile.json" "$renderer/assets/materials/ZxcMobile.materials.json" "$tmp/terrain.metallib" "$tmp/palm.metallib" "$tmp/vehicle.metallib")
    if [[ "$mode" == --chase-metal || "$mode" == --drawable-metal ]];then metalArgs+=("$tmp/shared.json");fi
    "$tmp/metal" "${metalArgs[@]}"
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
stageFlags=();stageExtra=()
if [[ "$mode" == --chase-host || "$mode" == --chase-negative-controls || "$mode" == --drawable-host || "$mode" == --drawable-negative-controls || "$mode" == --live-host || "$mode" == --live-negative-controls || "$mode" == --four-tile-live-host || "$mode" == --four-tile-live-negative-controls ]];then
    stageFlags=(-D HIGHWAY_CITY_CHASE_VIEW -D HIGHWAY_CITY_CHASE_HOST_ONLY);stageExtra=("${chaseFiles[@]}")
fi
compile() {
    "$swift" -O -whole-module-optimization -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library \
      -D HIGHWAY_ASSET_CONTRACT_HOST_ONLY -D HIGHWAY_PALM_PACK_HOST_ONLY -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY \
      -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_STAGE_HOST_ONLY \
      "${stageFlags[@]}" "${sourceFiles[@]}" "${visualFiles[@]}" "${stageExtra[@]}" "${inputFiles[@]}" "$stock/tests/StockTerrainFixture.swift" "$2" "$here/CityStageChecks.swift" -o "$1"
}
run() {
    "$1" "$world/fixtures/HeliosOrbitalTiles.json" "$frame/fixtures/PalmPlacements.json" "$pack/palm-catalog.v1.json" "$tmp/package" "$terrain/fixtures" "$tmp/session.json" "$tmp/stock.json" "$tmp/textures" "$tmp/tower.json" "$tmp/draw.json"
}
# Separate actual platform input source gate, without modifying its owner.
node "$input/tests/generate-oracle.mjs" --check "$tmp/input.json"
"$swift" -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library "$input/LandscapeArrowInput.swift" "$input/LandscapeArrowData.generated.swift" "$input/tests/InputChecks.swift" -o "$tmp/input-checks"
"$tmp/input-checks" "$tmp/input.json"
compile "$tmp/checks" "$stage/CityPracticeStage.swift"
run "$tmp/checks"
if [[ "$mode" == --chase-host || "$mode" == --chase-negative-controls || "$mode" == --drawable-host || "$mode" == --drawable-negative-controls || "$mode" == --live-host || "$mode" == --live-negative-controls || "$mode" == --four-tile-live-host || "$mode" == --four-tile-live-negative-controls ]];then
    # Real independent owner camera and shared material oracles on this
    # same source tree. No synthesized live atmosphere or source pose
    # fed to the stage's actual feedback owner.
    node "$chase/tests/generate-chase-oracle.mjs" "$tmp/session.json" "$tmp/pose.json" "$tmp/chase.json"
    node "$composite/tests/generate-shared-chase-oracle.mjs" "$tmp/session.json" "$tmp/pose.json" "$tmp/chase.json" "$tmp/shared.json"
    node "$replay/tests/replay-source-oracle.mjs" "$tmp/replay.json"
    "$swift" -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library -D HIGHWAY_CITY_CHASE_HOST_ONLY \
      "${sourceFiles[@]}" "$chase/CityChaseWorld.swift" "$chase/CityChaseCamera.swift" "$chase/tests/CityChaseChecks.swift" -o "$tmp/chase-owner"
    "$tmp/chase-owner" "$world/fixtures/HeliosOrbitalTiles.json" "$tmp/chase.json"
    compileChase() {
      "$swift" -O -whole-module-optimization -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library \
        -D HIGHWAY_ASSET_CONTRACT_HOST_ONLY -D HIGHWAY_PALM_PACK_HOST_ONLY -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY \
        -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_STAGE_HOST_ONLY "${stageFlags[@]}" \
        "${sourceFiles[@]}" "${visualFiles[@]}" "${stageExtra[@]}" "$stock/tests/StockTerrainFixture.swift" "$composite/tests/CompositeFixture.swift" "$2" "$here/CityStageChaseChecks.swift" -o "$1"
    }
    runChase() {
      "$1" "$world/fixtures/HeliosOrbitalTiles.json" "$frame/fixtures/PalmPlacements.json" "$pack/palm-catalog.v1.json" "$tmp/package" "$terrain/fixtures" "$tmp/replay.json" "$tmp/stock.json" "$tmp/shared.json" "$tmp/session.json"
    }
    compileChase "$tmp/chase-stage" "$stage/CityPracticeStage.swift"
    runChase "$tmp/chase-stage"
    if [[ "$mode" == --chase-negative-controls ]];then
      mutateChase() {
        name=$1;edit=$2;witness=$3
        sed "$edit" "$stage/CityPracticeStage.swift" >"$tmp/$name.swift"; ! cmp -s "$stage/CityPracticeStage.swift" "$tmp/$name.swift"
        compileChase "$tmp/$name" "$tmp/$name.swift"
        if runChase "$tmp/$name" >"$tmp/$name.log" 2>&1;then echo "Unexpected Chase mutant green: $name" >&2;exit 1;fi
        grep -Fq "$witness" "$tmp/$name.log" || { cat "$tmp/$name.log" >&2;exit 1; }
        echo "CITY_STAGE_CHASE_MUTANT_REJECTED $name: $witness"
      }
      mutateChase lostDisplayDelta 's/paired.camera.sample(displaySeconds:displaySeconds,resetView:resetView/paired.camera.sample(displaySeconds:0,resetView:resetView/' 'actual source difference'
      mutateChase lostFixedCut '/let actual=try owner.sample(session.snapshot,lease:session.lease,displaySeconds:displaySeconds,resetView:resetView)/,/return .init(stageFrame:frame,model:actual)/s/dropChasePresentation()/()/' 'switching back to Chase requires real cut'
      mutateChase materialBeforeOwner '/private func withBoundChaseScene/,/private static func checkChaseView/{s/guard let joined=try paired.shared.withAccepted/if case .legacy(let rows)=authority{_=try CityStockTerrainUniforms(rows)};guard let joined=try paired.shared.withAccepted/;}' 'wrong-size joined frame inspected malformed material'
    fi
fi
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
if [[ "$mode" == --drawable-negative-controls ]];then
    mutateBatch() {
        name=$1;edit=$2;witness=$3
        sed "$edit" "$stage/CityPracticeStage.swift" >"$tmp/$name.swift"; ! cmp -s "$stage/CityPracticeStage.swift" "$tmp/$name.swift"
        compile "$tmp/$name" "$tmp/$name.swift"
        if run "$tmp/$name" >"$tmp/$name.log" 2>&1;then echo "Unexpected actual batch/drain mutant green: $name" >&2;exit 1;fi
        grep -Fq "$witness" "$tmp/$name.log" || { cat "$tmp/$name.log" >&2;exit 1; }
        echo "CITY_STAGE_DRAWABLE_MUTANT_REJECTED $name: $witness"
    }
    mutateBatch prematureSample 's/if due>0,let sampleInput/if let sampleInput/' 'zero due never consumes actual touch sample'
    mutateBatch reentrantSampler '/if due>0,let sampleInput {/,/let batch=raw/{s/acceptingFrame=true/acceptingFrame=false/;}' 'eight native ticks consume one immutable input sample'
    mutateBatch foreignTerminal 's/guard receipt.identity==expected,result==nil/guard result==nil/' 'foreign old resource generation cannot terminal a new flight'
fi
if [[ "$mode" == --live-host || "$mode" == --live-negative-controls || "$mode" == --four-tile-live-host || "$mode" == --four-tile-live-negative-controls ]];then
    # Generate the independent exact original live source tape, not any
    # stage-derived expected values. Legacy and actual source owner unchanged.
    node "$liveMaterial/tests/generate-live-material-oracle.mjs" "$tmp/session.json" "$tmp/chase.json" "$tmp/live.json" "$tmp/shared.json"
    compileLive() {
      "$swift" -O -whole-module-optimization -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library \
        -D HIGHWAY_ASSET_CONTRACT_HOST_ONLY -D HIGHWAY_PALM_PACK_HOST_ONLY -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY \
        -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_STAGE_HOST_ONLY "${stageFlags[@]}" \
        "${sourceFiles[@]}" "${visualFiles[@]}" "${stageExtra[@]}" "$stock/tests/StockTerrainFixture.swift" "$2" "$here/CityStageLiveMaterialChecks.swift" -o "$1"
    }
    runLive() {
      "$1" "$world/fixtures/HeliosOrbitalTiles.json" "$frame/fixtures/PalmPlacements.json" "$pack/palm-catalog.v1.json" "$tmp/package" "$terrain/fixtures" "$tmp/live.json"
    }
    compileLive "$tmp/live-stage" "$stage/CityPracticeStage.swift"
    runLive "$tmp/live-stage"
    if [[ "$mode" == --live-negative-controls ]];then
      mutateLive() {
        name=$1;edit=$2;witness=$3
        sed "$edit" "$stage/CityPracticeStage.swift" >"$tmp/$name.swift"; ! cmp -s "$stage/CityPracticeStage.swift" "$tmp/$name.swift"
        compileLive "$tmp/$name" "$tmp/$name.swift"
        if runLive "$tmp/$name" >"$tmp/$name.log" 2>&1;then echo "Unexpected actual live mutant green: $name" >&2;exit 1;fi
        grep -Fq "$witness" "$tmp/$name.log" || { cat "$tmp/$name.log" >&2;exit 1; }
        echo "CITY_STAGE_LIVE_MUTANT_REJECTED $name: $witness"
      }
      mutateLive lostLiveDelta 's/material.sample(view:joined,displaySeconds:dt)/material.sample(view:joined,displaySeconds:0)/' 'stage accepted live display interval exactly once'
      mutateLive liveFallback 's/}catch{freeze(.paused(.materialUnavailable));throw error}/}catch{throw error}/' 'actual tick 401 material refusal paused'
      mutateLive rawLaneLeak 's/guard chaseLane == nil || chaseLane==lane else/guard true else/' 'selected live stage cannot enter raw Chase lane'
    fi
fi
if [[ "$mode" == --four-tile-live-host || "$mode" == --four-tile-live-negative-controls ]];then
    # The exact independent extended original route, not injected native
    # pose or authority. Keep the 2,712-row old sampled gate above intact.
    node "$liveMaterial/tests/extend-four-tile-session.mjs" "$tmp/session.json" "$tmp/extended-session.json"
    node "$pose/tests/generate-pose-oracle.mjs" "$tmp/extended-session.json" "$tmp/extended-pose.json"
    node "$chase/tests/generate-chase-oracle.mjs" "$tmp/extended-session.json" "$tmp/extended-pose.json" "$tmp/extended-chase.json"
    node "$composite/tests/generate-shared-chase-oracle.mjs" "$tmp/extended-session.json" "$tmp/extended-pose.json" "$tmp/extended-chase.json" "$tmp/extended-legacy.json"
    node "$liveMaterial/tests/generate-live-material-oracle.mjs" "$tmp/extended-session.json" "$tmp/extended-chase.json" "$tmp/extended-material.json" "$tmp/extended-legacy.json" --four-tile
    compileFourTile() {
      "$swift" -O -whole-module-optimization -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library \
        -D HIGHWAY_ASSET_CONTRACT_HOST_ONLY -D HIGHWAY_PALM_PACK_HOST_ONLY -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY \
        -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_STAGE_HOST_ONLY "${stageFlags[@]}" \
        "${sourceFiles[@]}" "${visualFiles[@]}" "${stageExtra[@]}" "$stock/tests/StockTerrainFixture.swift" "$2" "$here/CityStageFourTileMaterialChecks.swift" -o "$1"
    }
    runFourTile() {
      "$1" "$world/fixtures/HeliosOrbitalTiles.json" "$frame/fixtures/PalmPlacements.json" "$pack/palm-catalog.v1.json" "$tmp/package" "$terrain/fixtures" "$tmp/extended-material.json" "$tmp/session.json"
    }
    compileFourTile "$tmp/four-tile-stage" "$stage/CityPracticeStage.swift"
    runFourTile "$tmp/four-tile-stage"
    if [[ "$mode" == --four-tile-live-negative-controls ]];then
      mutateFourTile() {
        name=$1;edit=$2;witness=$3
        sed "$edit" "$stage/CityPracticeStage.swift" >"$tmp/$name.swift"; ! cmp -s "$stage/CityPracticeStage.swift" "$tmp/$name.swift"
        compileFourTile "$tmp/$name" "$tmp/$name.swift"
        if runFourTile "$tmp/$name" >"$tmp/$name.log" 2>&1;then echo "Unexpected actual canonical mutant green: $name" >&2;exit 1;fi
        grep -Fq "$witness" "$tmp/$name.log" || { cat "$tmp/$name.log" >&2;exit 1; }
        echo "CITY_STAGE_FOUR_TILE_LIVE_MUTANT_REJECTED $name: $witness"
      }
      mutateFourTile implicitCanonical 's/liveMaterialQualification:CityStageLiveQualification = .sampledChase/liveMaterialQualification:CityStageLiveQualification = .canonicalFourTileChase/g' 'default stage remains historical sampled qualification'
      mutateFourTile lostConfiguredScope 's/CityLiveClearMaterialOwner(shared:shared,qualification:liveMaterialQualification)/CityLiveClearMaterialOwner(shared:shared,qualification:.sampledChase)/' 'configured canonical owner initial genuine receipt'
      mutateFourTile canonicalRawBeforeLive 's/if liveMaterialQualification == .canonicalFourTileChase{chaseLane = .live}/if false{chaseLane = .live}/' 'explicit canonical stage cannot enter raw Chase before first live view'
      mutateFourTile historicalReparse 's/return try owner.withAccepted(receipt){\$0.uniform}/return try owner.withAccepted(receipt){try CityStockTerrainUniforms.clearHeliosChase(\$0.rawUniform)}/' 'canonical exact current material must not be reparsed through historical cap'
    fi
fi
# New lab does not activate any package/app/source target.
root=$(CDPATH= cd -- "$stage/../../../.." && pwd)
for f in "$root"/native/ios/HighwayNative{,Practice,PracticeUITest}.xcodeproj/project.pbxproj; do
    ! grep -q 'city-lab/stage/' "$f"
done
