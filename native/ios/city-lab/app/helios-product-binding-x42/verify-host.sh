#!/usr/bin/env bash
# Real CityPracticeStage + actual full-effects session; no application target.
set -euo pipefail
x42=$(cd "$(dirname "$0")"&&pwd);x41="$x42/../helios-product-session-x41";q="$x41/../helios-runtime-window-x38";city=$(cd "$q/../.."&&pwd);world="$city/world";stage="$city/stage"
x36="$q/../helios-driving-replay-x36";phys="$city/../core/physics"
renderer="$city/../renderer";assets="$renderer/assets/contract";pack="$assets/palm-pack";palm="$pack/metal";frame="$city/frame";terrain="$frame/terrain";stock="$terrain/metal";composite="$frame/composite-metal";draw="$frame/vehicle-draw";pose="$frame/vehicle-pose";replay="$city/visual-replay"
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT;ulimit -c 0 || true
# On another host (notably Darwin), run exactly the previously captured
# Node/V8 Linux source tape. The override is explicit and requires its
# exact companion registry, not a local Node regeneration.
sealed=false
if [[ "${1:-}" == --sealed-oracle ]];then
    [[ $# == 3 ]] || { echo 'Usage: verify.sh --sealed-oracle ORACLE REGISTRY' >&2; exit 2; }
    sealed=true; oracle=$2; registry=$3
else
    [[ $# -le 1 ]] || { echo 'Usage: verify.sh [REGISTRY]' >&2; exit 2; }
    node "$q/generate-route.mjs" "$tmp/oracle-generated.json"
    oracle="$tmp/oracle-generated.json"; registry=${1:-}
    if [[ -z "$registry" ]];then
        node "$world/vehicle-traffic-qualification/tests/generate-traffic-oracle.mjs" "$tmp/registry-generated.json" "$tmp/components.json"
        registry="$tmp/registry-generated.json"
    fi
fi
# Validate and snapshot bytes before any native source generation or
# compiler invocation, so caller paths cannot be swapped after the check.
python3 - "$oracle" "$registry" "$tmp" <<'PY_SEAL'
from pathlib import Path
from hashlib import sha256
import json,sys
out=Path(sys.argv[3])
pins=[("oracle",sys.argv[1],"3a53dcd1daf1d713534bc53e7b0eb28459bb7ae9b89bb97093480ec74fbae957"),
      ("registry",sys.argv[2],"913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5")]
for name,path,want in pins:
    raw=Path(path).read_bytes()
    if sha256(raw).hexdigest()!=want:
        raise SystemExit("X38_SEAL_REJECT "+name+" SHA256 mismatch")
    value=json.loads(raw)
    if value["sourceRevision"]!="9c9b6057e748332cb172de3b7a96a4158debb9c6" or value["sourceTree"]!="b6ee798ba74c022ec92094864d083bbe56fb7cd1":
        raise SystemExit("X38_SEAL_REJECT "+name+" source pin mismatch")
    (out/(name+".json")).write_bytes(raw)
    print("X38_SEAL_PASS",name,want)
PY_SEAL
registry="$tmp/registry.json"
python3 "$world/helios-archive-loader-x36/make-helios-archive-overlay.py" "$tmp/CityTileArchive.swift"
python3 "$world/helios-traffic-expansion-x36/make-response-probe.py" "$tmp/CityTrafficResponse.swift"
python3 "$q/../helios-session-contract-x36/make-checkpoint-overlay.py" "$tmp/CityCheckpoint.swift"
python3 "$x36/make-overlays.py" "$tmp"
python3 "$x41/make-product-stage-overlay.py" "$stage/CityPracticeStage.swift" "$tmp/CityPracticeStage.swift"
python3 "$x42/make-binding-host-main.py" "$x41/ProductMain.swift.txt" "$tmp/BindingMain.swift.txt"
python3 - "$world/vehicle-session/tests/CityVehicleSessionChecks.swift" "$tmp/BindingMain.swift.txt" "$tmp/RuntimeChecks.swift" <<'PY_CHECKS'
from hashlib import sha256
from pathlib import Path
import sys
a=Path(sys.argv[1]).read_bytes()
assert sha256(a).hexdigest()=='f1afbbf10006d9f12a23004437c090a422e3268d566192f9702a5fd52912dc84'
Path(sys.argv[3]).write_text(a.decode().split('@main struct CityVehicleSessionChecks')[0]+Path(sys.argv[2]).read_text())
PY_CHECKS
mkdir -p "$tmp/package/city/foliage"; cp "$pack/Palm.native.bin" "$tmp/package/city/foliage/palm.native.bin"
src=("$tmp/CityTileArchive.swift" "$tmp/CityTrafficResponse.swift" "$tmp/CityCheckpoint.swift" "$tmp/CityGreenStart.swift" "$tmp/CityVehicleSession.swift" "$tmp/CityPracticeStage.swift" "$tmp/RuntimeChecks.swift" "$world/traffic-only-terrain-x36/CityTrafficOnlyTerrain.swift" "$world/helios-admission-x36/CityHeliosAdmission.swift")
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
for f in contact/CityContact vehicle-traffic-qualification/CityTrafficRegistry vehicle-recover-transition/CityRecoverTransition vehicle-support/CityVehicleSupport vehicle-motion/CityVehicleMotion vehicle-controls/CityVehicleControls vehicle-wall-response/CityGroundedWallResponse vehicle-street-response/CityStreetResponse; do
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
src+=("$city/package/CityPracticeResourceBundle.swift" "$x42/CityHeliosProductBindingX42.swift")
physical="$tmp/CityHeliosPhysicalAssetsX42";mkdir "$physical"
cp "$world/helios-expansion-data-x36/terrain-helios-13.json" "$physical/terrain-helios-13.json"
cp "$registry" "$physical/traffic-registry.json"
cp "$world/traffic-only-terrain-x36/traffic-only-elevation.bin" "$physical/traffic-only-elevation.bin"

# The sealed replay qualifies the same effective Swift graph, not a
# similarly named binary. Check every ordered compiled input, including
# disposable overlays and X37 reference math.
if [[ -d "$angular" ]];then
    python3 - "$x42/exact-host-graph-sha256.txt" "$x41/exact-graph-sha256.txt" "${src[@]}" <<'PY_GRAPH'
from pathlib import Path
from hashlib import sha256
import sys
expected=Path(sys.argv[1]).read_text().splitlines()
prior=Path(sys.argv[2]).read_text().splitlines()
paths=list(map(Path,sys.argv[3:]))
if len(prior)!=53 or len(expected)!=55 or any(a!=b for i,(a,b) in enumerate(zip(prior,expected)) if i!=6):
    raise SystemExit("X42_SEAL_REJECT altered X41 physical graph")

actual=[sha256(p.read_bytes()).hexdigest()+" "+p.name for p in paths]
if actual!=expected:
    raise SystemExit("X42_SEAL_REJECT exact Swift graph mismatch")
print("X42_SEAL_PASS exact Swift graph",len(actual),"files")
PY_GRAPH
fi
"${SWIFTC:-swiftc}" -Onone -module-cache-path "$tmp/modules" -parse-as-library -swift-version 5 \
  -D HIGHWAY_ASSET_CONTRACT_HOST_ONLY -D HIGHWAY_PALM_PACK_HOST_ONLY -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY \
  -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_STAGE_HOST_ONLY "${src[@]}" -o "$tmp/runtime"
"$tmp/runtime" "$tmp/oracle.json" "$world/fixtures/HeliosOrbitalTiles.json" "$physical/terrain-helios-13.json" "$physical/traffic-registry.json" "$physical/traffic-only-elevation.bin" "$frame/fixtures/PalmPlacements.json" "$pack/palm-catalog.v1.json" "$tmp/package" "$terrain/fixtures"
