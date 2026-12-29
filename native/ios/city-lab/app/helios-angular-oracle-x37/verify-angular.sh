#!/usr/bin/env bash
# Exact-host read-only audit; source and native app targets remain untouched.
set -eu
candidate=false;bare=false
if [ "${1:-}" = --candidate ];then candidate=true;shift;fi
if [ "${1:-}" = --bare ];then bare=true;shift;fi
q=$(cd "$(dirname "$0")"&&pwd);world=$(cd "$q/../../world"&&pwd);phys=$(cd "$q/../../../core/physics"&&pwd)
out=$1;registry=$2;[ "$#" = 2 ];mkdir "$out"
tmp="$out/generated";mkdir "$tmp"
node "$q/capture-angular.mjs" "$out/js.tsv"
node "$q/../helios-driving-replay-x36/generate-replay.mjs" "$out/oracle.json"
python3 "$world/helios-archive-loader-x36/make-helios-archive-overlay.py" "$tmp/CityTileArchive.swift"
python3 "$world/helios-traffic-expansion-x36/make-response-probe.py" "$tmp/CityTrafficResponse.swift"
python3 "$q/../helios-session-contract-x36/make-checkpoint-overlay.py" "$tmp/CityCheckpoint.swift"
python3 "$q/../helios-driving-replay-x36/make-overlays.py" "$tmp"
if [ "$candidate" = true ];then
  python3 "$q/make-relaxation-overlay.py" "$tmp/CityVehicleTyres.swift"
  if [ "$bare" = false ];then python3 "$q/make-angular-probe.py" "$tmp" --candidate;fi
else
  [ "$bare" = false ];python3 "$q/make-angular-probe.py" "$tmp"
fi
src=("$tmp/CityTileArchive.swift" "$tmp/CityTrafficResponse.swift" "$tmp/CityCheckpoint.swift" "$tmp/CityGreenStart.swift" "$tmp/CityVehicleSession.swift" "$tmp/ReplayChecks.swift" "$world/traffic-only-terrain-x36/CityTrafficOnlyTerrain.swift" "$tmp/CityVehicleTyres.swift")
if [ "$candidate" = true ];then src+=("$q/Node24RelaxationExp.swift");fi
for f in contact/CityContact vehicle-traffic-qualification/CityTrafficRegistry vehicle-recover-transition/CityRecoverTransition vehicle-support/CityVehicleSupport vehicle-motion/CityVehicleMotion vehicle-controls/CityVehicleControls vehicle-wall-response/CityGroundedWallResponse vehicle-street-response/CityStreetResponse; do src+=("$world/$f.swift");done
for f in math/PassReferenceTrig integration/{PassMotion,PassMotionData.generated} assists/{PassAssists,PassAssistData.generated} PassDrivetrain StockPassData.generated TickClock tires/{PassTires,StockPassTireData.generated} suspension/{PassSuspension,PassSuspensionData.generated} session/{GroundedPassSession,PassSessionData.generated} route/{CanyonPassRoute,CanyonRouteData.generated} rail/{CanyonRailContact,StockRailData.generated}; do src+=("$phys/$f.swift");done
for level in Onone O;do
  (
    swiftc "-$level" -module-cache-path "$out/modules-$level" -parse-as-library -swift-version 5 "${src[@]}" -o "$out/check-$level"
    status=0
    "$out/check-$level" "$world/helios-expansion-data-x36/terrain-helios-13.json" "$out/oracle.json" "$registry" "$world/traffic-only-terrain-x36/traffic-only-elevation.bin" >"$out/$level.tsv" 2>&1 || status=$?
    echo "$level exit=$status"
    if [ "$candidate" = true ];then [ "$status" = 0 ] || { cat "$out/$level.tsv" | grep -E '^X36_REPLAY_(ERROR|MISMATCH|SUMMARY)'; exit 1; }
      grep -F 'X36_REPLAY_SUMMARY complete=7/7 matched=1680 failures=0 ' "$out/$level.tsv"
    else
      [ "$status" = 1 ]
      grep -Fx 'X36_CHECKPOINT_WORD helios151/240 native=bc6eda6f3ae1e8aa json=bc6eda6f3ae1e8ac js=bc6eda6f3ae1e8ac' "$out/$level.tsv"
      grep -F 'X36_REPLAY_SUMMARY complete=6/7 matched=1679 failures=1 ' "$out/$level.tsv"
    fi
    grep -E '^X36_REPLAY_(SUMMARY|MISMATCH)|^X36_CHECKPOINT_WORD' "$out/$level.tsv"
  ) &
  if [ "$level" = Onone ];then first=$!;else second=$!;fi
done
wait "$first";wait "$second"
if [ "$bare" = false ];then
  expected=baseline;if [ "$candidate" = true ];then expected=exact;fi
  python3 "$q/compare.py" "--expect=$expected" "$out/js.tsv" "$out/Onone.tsv" "$out/O.tsv"
fi
