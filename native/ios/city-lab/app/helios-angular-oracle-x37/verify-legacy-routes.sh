#!/usr/bin/env bash
# Unmodified old exact-scope source oracle and assertions. Only one
# candidate tyre call-site overlay plus bounded helper in a private graph.
set -eu
q=$(cd "$(dirname "$0")"&&pwd);world=$(cd "$q/../../world"&&pwd);phys=$(cd "$q/../../../core/physics"&&pwd)
out=$1;west=$2;registry=$3;shift 3
if [ "$#" = 0 ];then set -- --recover --checkpoint --green-start --traffic --west --tower --street legacy;fi
mkdir "$out"
python3 "$q/make-relaxation-overlay.py" "$out/CityVehicleTyres.swift"
src=("$out/CityVehicleTyres.swift" "$q/Node24RelaxationExp.swift" "$world/vehicle-session/tests/CityVehicleSessionChecks.swift")
for f in CityTileArchive vehicle-session/CityVehicleSession vehicle-traffic-qualification/CityTrafficResponse vehicle-traffic-qualification/CityTrafficRegistry vehicle-green-start/CityGreenStart vehicle-checkpoint/CityCheckpoint contact/CityContact vehicle-recover-transition/CityRecoverTransition vehicle-support/CityVehicleSupport vehicle-motion/CityVehicleMotion vehicle-controls/CityVehicleControls vehicle-wall-response/CityGroundedWallResponse vehicle-street-response/CityStreetResponse; do src+=("$world/$f.swift");done
for f in math/PassReferenceTrig integration/{PassMotion,PassMotionData.generated} assists/{PassAssists,PassAssistData.generated} PassDrivetrain StockPassData.generated TickClock tires/{PassTires,StockPassTireData.generated} suspension/{PassSuspension,PassSuspensionData.generated} session/{GroundedPassSession,PassSessionData.generated} route/{CanyonPassRoute,CanyonRouteData.generated} rail/{CanyonRailContact,StockRailData.generated}; do src+=("$phys/$f.swift");done
swiftc -O -module-cache-path "$out/modules" -parse-as-library -swift-version 5 "${src[@]}" -o "$out/check"
legacy="$world/fixtures/HeliosOrbitalTiles.json"
for mode in "$@";do
  case "$mode" in
    --recover|--checkpoint|--green-start|--traffic)
      node "$world/vehicle-session/tests/generate-session-oracle.mjs" "$out/oracle.json" "$mode" >"$out/$mode-source.log"
      "$out/check" "$west" "$out/oracle.json" "$mode" "$registry" "$legacy" >"$out/$mode.log" ;;
    --west)
      node "$world/vehicle-session/tests/generate-session-oracle.mjs" "$out/oracle.json" "$mode" >"$out/$mode-source.log"
      "$out/check" "$west" "$out/oracle.json" "$mode" "$legacy" >"$out/$mode.log" ;;
    --tower|--street)
      node "$world/vehicle-session/tests/generate-session-oracle.mjs" "$out/oracle.json" "$mode" >"$out/$mode-source.log"
      "$out/check" "$legacy" "$out/oracle.json" "$mode" >"$out/$mode.log" ;;
    legacy)
      node "$world/vehicle-session/tests/generate-session-oracle.mjs" "$out/oracle.json" >"$out/legacy-source.log"
      "$out/check" "$legacy" "$out/oracle.json" >"$out/legacy.log" ;;
    *) echo "Unknown mode: $mode" >&2;exit 1;;
  esac
  echo "X37_LEGACY_ROUTE_PASS $mode"
  cat "$out/$mode.log"
done
