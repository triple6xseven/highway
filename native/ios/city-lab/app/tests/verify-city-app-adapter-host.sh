#!/bin/bash
# Real original native stage/reducer on a verified package; separate Apple
# UI/GPU gate required. Package Swift source pinned to reviewed public6bd171ca.
set -euo pipefail
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
app="$here/..";city="$app/..";stage="$city/stage";world="$city/world";frame="$city/frame";replay="$city/visual-replay";terrain="$frame/terrain";stock="$terrain/metal";composite="$frame/composite-metal";pose="$frame/vehicle-pose";draw="$frame/vehicle-draw"
physics="$city/../core/physics";renderer="$city/../renderer";assets="$renderer/assets/contract";pack="$assets/palm-pack";palm="$pack/metal";input="$city/../platform/input"
root=${1:?verified CityPracticeAssets root required}
packageSwift=${2:-"$city/package/CityPracticeResourceBundle.swift"}
mode=${3:---host}
[[ "$mode" == --host || "$mode" == --negative-controls ]]
[[ "$(uname -s)" == Linux && "$(uname -m)" == x86_64 ]]
test "$(sha256sum "$packageSwift" | cut -d' ' -f1)" = 134ac9cbc9d505bfed40934e40a8e15cb2dbff487f91979eb6ddd3d0e9b6330f
# These five platform input blobs match exact release80b5d38 unchanged.
for row in \
 'd2c0d241afb5f663b0d28977fcd81ef6ef1d5cd0 LandscapeArrowInput.swift' \
 '4d39f6505f69db950a99e3231ebee3b201937ad3 LandscapeArrowData.generated.swift' \
 '533b53e1391a934a41139c1a6255256395564337 surface/ArrowTouchDispatch.swift' \
 '59ca1fbaa85fa82cbb4ba8226382bd305469907f surface/ArrowSurfaceLayout.swift' \
 'ec37c7565182a95160314a943c9ee5c9458a7990 surface/NativeArrowTouchSurface.swift';do
  test "$(git hash-object "$input/${row#* }")" = "${row%% *}"
done
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT HUP INT TERM;ulimit -c 0 || true
swift=${SWIFTC:-swiftc}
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
# The production adapter itself uses the actual stage-owned live material
# API. This portable test compiles only the input and receipt components.
compile() {
  "$swift" -O -whole-module-optimization -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library \
   -D HIGHWAY_ASSET_CONTRACT_HOST_ONLY -D HIGHWAY_PALM_PACK_HOST_ONLY -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY \
   -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_STAGE_HOST_ONLY -D HIGHWAY_CONTACT_SUPPORT_HOST_ONLY \
   "${sourceFiles[@]}" "${visualFiles[@]}" "$stock/tests/StockTerrainFixture.swift" "$stage/CityPracticeStage.swift" "$packageSwift" \
   "$input/LandscapeArrowInput.swift" "$input/LandscapeArrowData.generated.swift" "$input/surface/ArrowTouchDispatch.swift" \
   "$1" "$2" "$here/CityPracticeAppHostChecks.swift" -o "$3"
}
inputSource="$app/CityPracticeInputBinding.swift";eventsSource="$app/CityPracticeFrameEvents.swift"
compile "$inputSource" "$eventsSource" "$tmp/checks"
"$tmp/checks" "$root"
if [[ "$mode" == --negative-controls ]];then
  mutant() {
    local name=$1 source=$2 edit=$3 witness=$4 selectedInput="$inputSource" selectedEvents="$eventsSource"
    sed "$edit" "$source" > "$tmp/$name.swift"; ! cmp -s "$source" "$tmp/$name.swift"
    if [[ "$source" == "$inputSource" ]];then selectedInput="$tmp/$name.swift";else selectedEvents="$tmp/$name.swift";fi
    compile "$selectedInput" "$selectedEvents" "$tmp/$name"
    set +e; "$tmp/$name" "$root" > "$tmp/$name.log" 2>&1; result=$?; set -e
    test "$result" != 0 && grep -Fq "$witness" "$tmp/$name.log"
    echo "CITY_APP_ADAPTER_MUTANT_REJECTED $name: $witness"
  }
  mutant retained-lock "$inputSource" 's/run=nil;reducer.leaveRide()/run=nil;reducer.pause()/' 'pause clears lock and held fingers'
  mutant stale-lease "$inputSource" 's/currentLease==value/currentLease != nil/' 'stale DOWN cannot acquire fresh run'
  mutant displayed-before-terminal "$eventsSource" 's/item.run==run,item.completion?.completed==true,let shown/item.run==run,let shown/' 'actual presentation alone awaits successful terminal'
  mutant wrong-drain "$eventsSource" 's/value.terminal?.identity==outstanding/value.terminal != nil/' 'wrong/stale/partial drain rejected'
  mutant unbounded-receipts "$eventsSource" 's/if observations.count==Self.maxPresentationReceipts {observations.removeFirst()}/if false {observations.removeFirst()}/' 'bounded receipts'
  mutant old-terminal-current "$eventsSource" 's/run != nil \&\& pendingRun==run/run != nil/' 'old failed command cannot stop new run'
fi
