#!/usr/bin/env bash
# Real CityPracticeStage + actual full-effects session; no application target.
set -euo pipefail
x44=$(cd "$(dirname "$0")"&&pwd);x43="$x44/../../app/helios-product-physical-x43";x42="$x43/../helios-product-binding-x42";x41="$x42/../helios-product-session-x41";q="$x41/../helios-runtime-window-x38";city=$(cd "$q/../.."&&pwd);world="$city/world";stage="$city/stage"
x36="$q/../helios-driving-replay-x36";phys="$city/../core/physics"
renderer="$city/../renderer";assets="$renderer/assets/contract";pack="$assets/palm-pack";palm="$pack/metal";frame="$city/frame";terrain="$frame/terrain";stock="$terrain/metal";composite="$frame/composite-metal";draw="$frame/vehicle-draw";pose="$frame/vehicle-pose";replay="$city/visual-replay"
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT;ulimit -c 0 || true
# Run the original qualified Node/Linux source tapes, or take an exact prior
# capture on another host; all bytes are sealed before native compilation.
if [[ "${1:-}" == --sealed ]];then
    [[ $# == 6 ]] || { echo 'Usage: verify-host.sh --sealed OLD OUTER NEXT REGISTRY CORRIDOR' >&2; exit 2; }
    old=$2;outer=$3;next=$4;registry=$5;corridor=$6
else
    [[ $# == 0 ]] || { echo 'Usage: verify-host.sh' >&2; exit 2; }
    old="$tmp/old-generated.json";outer="$tmp/outer-generated.json";next="$tmp/next-generated.json";registry="$tmp/registry-generated.json";corridor="$tmp/corridor-generated.json"
    node "$q/generate-route.mjs" "$old"
    node "$world/helios-contact-product-x41/capture-route.mjs" "$outer" "$tmp/query.json"
    node "$x43/capture-boundary.mjs" "$next"
    node "$x44/capture-corridor.mjs" "$corridor"
    node "$world/vehicle-traffic-qualification/tests/generate-traffic-oracle.mjs" "$registry" "$tmp/components.json"
fi
python3 - "$old" "$outer" "$next" "$registry" "$corridor" "$tmp" <<'PY_SEAL'
from pathlib import Path
from hashlib import sha256
import json,sys
out=Path(sys.argv[6])
pins=[("oracle",sys.argv[1],"3a53dcd1daf1d713534bc53e7b0eb28459bb7ae9b89bb97093480ec74fbae957"),
      ("outer",sys.argv[2],"afe203ea88c65e995e4fe838982840cf24403e0cc8cb1eceb65bfaf5ae89e613"),
      ("next",sys.argv[3],"acd0482bc872e2f0129dc60b66f124fc23dadc7aba50cb681d6cda83eac44911"),
      ("registry",sys.argv[4],"913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5"),
      ("corridor",sys.argv[5],"f32167e4431675c33c746e4f92ceae1bf454594499c738b28d844da19145aa6b")]
for name,path,want in pins:
    raw=Path(path).read_bytes()
    if sha256(raw).hexdigest()!=want:raise SystemExit("X44_SEAL_REJECT "+name+" SHA256 mismatch")
    value=json.loads(raw)
    if value["sourceRevision"]!="9c9b6057e748332cb172de3b7a96a4158debb9c6" or value["sourceTree"]!="b6ee798ba74c022ec92094864d083bbe56fb7cd1":raise SystemExit("X44_SEAL_REJECT "+name+" source pin mismatch")
    (out/(name+".json")).write_bytes(raw)
    print("X44_SEAL_PASS",name,want)
PY_SEAL
registry="$tmp/registry.json"
python3 "$world/helios-archive-loader-x36/make-helios-archive-overlay.py" "$tmp/CityTileArchiveX36.swift"
x42physical="$world/helios-tile132-qualification-x42"
python3 "$x42physical/make-overlays.py" "$tmp"
python3 "$world/helios-traffic-expansion-x36/make-response-probe.py" "$tmp/CityTrafficResponse.swift"
python3 "$q/../helios-session-contract-x36/make-checkpoint-overlay.py" "$tmp/CityCheckpointX36.swift"
python3 "$x36/make-overlays.py" "$tmp"
mv "$tmp/CityVehicleSession.swift" "$tmp/CityVehicleSessionX36.swift"
mv "$tmp/CityGreenStart.swift" "$tmp/CityGreenStartX36.swift"
python3 "$x42physical/make-session-scope.py" "$tmp"
python3 "$x41/make-product-stage-overlay.py" "$stage/CityPracticeStage.swift" "$tmp/CityPracticeStageX41.swift"
python3 "$x43/make-stage-scope.py" "$tmp"
python3 "$x44/make-overlays.py" "$tmp"
python3 "$x44/make-session-overlay.py" "$tmp"
python3 "$x42/make-binding-host-main.py" "$x41/ProductMain.swift.txt" "$tmp/BindingMainX42.swift.txt"
python3 "$x43/make-host-main.py" "$tmp/BindingMainX42.swift.txt" "$tmp/BindingMainX43.swift.txt"
python3 "$x44/make-host-main.py" "$tmp/BindingMainX43.swift.txt" "$tmp/BindingMain.swift.txt"
python3 - "$world/vehicle-session/tests/CityVehicleSessionChecks.swift" "$tmp/BindingMain.swift.txt" "$tmp/RuntimeChecks.swift" <<'PY_CHECKS'
from hashlib import sha256
from pathlib import Path
import sys
a=Path(sys.argv[1]).read_bytes()
assert sha256(a).hexdigest()=='f1afbbf10006d9f12a23004437c090a422e3268d566192f9702a5fd52912dc84'
Path(sys.argv[3]).write_text(a.decode().split('@main struct CityVehicleSessionChecks')[0]+Path(sys.argv[2]).read_text())
PY_CHECKS
mkdir -p "$tmp/package/city/foliage"; cp "$pack/Palm.native.bin" "$tmp/package/city/foliage/palm.native.bin"
src=("$tmp/CityTileArchive.swift" "$tmp/CityTrafficResponse.swift" "$tmp/CityCheckpoint.swift" "$tmp/CityGreenStart.swift" "$tmp/CityVehicleSession.swift" "$tmp/CityPracticeStage.swift" "$tmp/RuntimeChecks.swift" "$world/traffic-only-terrain-x36/CityTrafficOnlyTerrain.swift" "$tmp/CityHeliosAdmission.swift")
# When composed with X37, use that owner's exact bounded Node24
# relaxation proposal instead of silently compiling the old call-site.
# For an independent X36 checkout this can point to the sibling X37 source.
angular=${X38_RELAXATION_OVERLAY:-"$q/../helios-angular-oracle-x37"}
tyres="$world/vehicle-tyres/CityVehicleTyres.swift"
if [[ -d "$angular" ]];then
    python3 "$angular/make-relaxation-overlay.py" "$tmp/CityVehicleTyres.swift"
    tyres="$tmp/CityVehicleTyres.swift"
    src+=("$angular/Node24RelaxationExp.swift")
    echo 'X38_MATH exact-X37'
else
    if [[ true ]];then echo 'X41 sealed replay requires exact X37 math' >&2;exit 2;fi
    echo 'X38_MATH old-X36'
fi
for f in contact/CityContact vehicle-traffic-qualification/CityTrafficRegistry vehicle-recover-transition/CityRecoverTransition vehicle-support/CityVehicleSupport vehicle-motion/CityVehicleMotion vehicle-controls/CityVehicleControls vehicle-street-response/CityStreetResponse; do
  if [[ "$f" == vehicle-street-response/CityStreetResponse ]];then src+=("$tmp/CityGroundedWallResponse.swift");fi
  src+=("$world/$f.swift")
done
src+=("$tyres")
for f in math/PassReferenceTrig integration/{PassMotion,PassMotionData.generated} assists/{PassAssists,PassAssistData.generated} PassDrivetrain StockPassData.generated TickClock tires/{PassTires,StockPassTireData.generated} suspension/{PassSuspension,PassSuspensionData.generated} session/{GroundedPassSession,PassSessionData.generated} route/{CanyonPassRoute,CanyonRouteData.generated} rail/{CanyonRailContact,StockRailData.generated}; do
  src+=("$phys/$f.swift")
done
src+=("$renderer/NativeRendererMath.swift" "$pose/CityVehiclePose.swift"
 "$assets/NativeAssetCatalog.swift" "$frame/CityFrameBinding.swift" "$terrain/CityTerrainPack.swift"
 "$pack/NativePalmPack.swift" "$pack/NativePalmInstance.swift" "$palm/NativePalmDrawContract.swift" "$replay/CityVisualReplay.swift"
 "$stock/CityStockTerrainContract.swift" "$composite/CityCompositeAdmission.swift" "$draw/CityVehicleDrawContract.swift")
input="$city/../platform/input"
src+=("$input/LandscapeArrowInput.swift" "$input/LandscapeArrowData.generated.swift" "$input/surface/ArrowTouchDispatch.swift" "$city/app/CityPracticeInputBinding.swift")
src+=("$city/package/CityPracticeResourceBundle.swift" "$x42/CityHeliosProductBindingX42.swift" "$tmp/CityHeliosProductBindingX43.swift" "$tmp/CityHeliosProductBindingX44.swift")
physical="$tmp/CityHeliosPhysicalAssetsX44";mkdir "$physical"
cp "$x44/terrain-asterion-36.json" "$physical/terrain-asterion-36.json"
cp "$registry" "$physical/traffic-registry.json"
cp "$world/traffic-only-terrain-x36/traffic-only-elevation.bin" "$physical/traffic-only-elevation.bin"
# Every ordered source, including prior X42 binder, is sealed against
# known bytes. No unreviewed alternate math, contact or app owner.
python3 - "$x44/exact-host-graph-sha256.txt" "$x43/exact-host-graph-sha256.txt" "${src[@]}" <<'PY_GRAPH'
from pathlib import Path
from hashlib import sha256
import sys
expected=Path(sys.argv[1]).read_text().splitlines()
prior=Path(sys.argv[2]).read_text().splitlines()
changed={"CityTileArchive.swift","CityGroundedWallResponse.swift","CityCheckpoint.swift","CityGreenStart.swift",
         "CityVehicleSession.swift","CityPracticeStage.swift","CityHeliosAdmission.swift","RuntimeChecks.swift"}
if len(prior)!=56 or len(expected)!=57 or expected[-1].split()[-1]!="CityHeliosProductBindingX44.swift":raise SystemExit("X44_SEAL_REJECT expected owner inventory")
if [x.split()[-1] for x in prior]!=[x.split()[-1] for x in expected[:-1]] or {a.split()[-1] for a,b in zip(prior,expected) if a!=b}!=changed:raise SystemExit("X44_SEAL_REJECT prior owners drift")
paths=list(map(Path,sys.argv[3:]))
actual=[sha256(p.read_bytes()).hexdigest()+" "+p.name for p in paths]
if actual!=expected:raise SystemExit("X44_SEAL_REJECT exact Swift graph mismatch")
print("X44_SEAL_PASS exact Swift graph",len(actual),"files")
PY_GRAPH
"${SWIFTC:-swiftc}" -Onone -module-cache-path "$tmp/modules" -parse-as-library -swift-version 5 \
  -D HIGHWAY_ASSET_CONTRACT_HOST_ONLY -D HIGHWAY_PALM_PACK_HOST_ONLY -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY \
  -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_STAGE_HOST_ONLY "${src[@]}" -o "$tmp/runtime"
"$tmp/runtime" "$tmp/oracle.json" "$world/fixtures/HeliosOrbitalTiles.json" "$physical/terrain-asterion-36.json" "$physical/traffic-registry.json" "$physical/traffic-only-elevation.bin" "$frame/fixtures/PalmPlacements.json" "$pack/palm-catalog.v1.json" "$tmp/package" "$terrain/fixtures" "$tmp/outer.json" "$world/helios-expansion-data-x36/terrain-helios-13.json" "$tmp/next.json" "$tmp/corridor.json" "$world/helios-tile132-qualification-x42/terrain-helios-14.json"
