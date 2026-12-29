#!/usr/bin/env bash
# Real CityPracticeStage + actual full-effects session; no application target.
set -euo pipefail
q=$(cd "$(dirname "$0")"&&pwd);city=$(cd "$q/../.."&&pwd);world="$city/world";stage="$city/stage"
x36="$q/../helios-driving-replay-x36";phys="$city/../core/physics"
renderer="$city/../renderer";assets="$renderer/assets/contract";pack="$assets/palm-pack";palm="$pack/metal";frame="$city/frame";terrain="$frame/terrain";stock="$terrain/metal";composite="$frame/composite-metal";draw="$frame/vehicle-draw";pose="$frame/vehicle-pose";replay="$city/visual-replay"
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT;ulimit -c 0 || true
python3 "$world/helios-archive-loader-x36/make-helios-archive-overlay.py" "$tmp/CityTileArchive.swift"
python3 "$world/helios-traffic-expansion-x36/make-response-probe.py" "$tmp/CityTrafficResponse.swift"
python3 "$q/../helios-session-contract-x36/make-checkpoint-overlay.py" "$tmp/CityCheckpoint.swift"
python3 "$x36/make-overlays.py" "$tmp"
python3 "$q/make-stage-overlay.py" "$tmp"
node "$q/generate-route.mjs" "$tmp/oracle.json"
registry=${1:-}
if [[ -z "$registry" ]];then
    node "$world/vehicle-traffic-qualification/tests/generate-traffic-oracle.mjs" "$tmp/registry.json" "$tmp/components.json"
    registry="$tmp/registry.json"
fi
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
swiftc -Onone -module-cache-path "$tmp/modules" -parse-as-library -swift-version 5 \
  -D HIGHWAY_ASSET_CONTRACT_HOST_ONLY -D HIGHWAY_PALM_PACK_HOST_ONLY -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY \
  -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_STAGE_HOST_ONLY "${src[@]}" -o "$tmp/runtime"
"$tmp/runtime" "$tmp/oracle.json" "$world/fixtures/HeliosOrbitalTiles.json" "$world/helios-expansion-data-x36/terrain-helios-13.json" "$registry" "$world/traffic-only-terrain-x36/traffic-only-elevation.bin" "$frame/fixtures/PalmPlacements.json" "$pack/palm-catalog.v1.json" "$tmp/package" "$terrain/fixtures"
