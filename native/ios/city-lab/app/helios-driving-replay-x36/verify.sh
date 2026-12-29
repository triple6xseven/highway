#!/usr/bin/env bash
# Host-only expansion proposal. Original files remain byte-identical.
set -eu
strict=false
if [ "${1:-}" = --require-all ]; then strict=true;shift;fi
q=$(cd "$(dirname "$0")"&&pwd);world=$(cd "$q/../../world"&&pwd);phys=$(cd "$q/../../../core/physics"&&pwd)
[ "$#" -le 3 ]; allworld=${1:-"$world"}; trafficDir=${2:-"$allworld/helios-traffic-expansion-x36"}; registry=${3:-}
tmp=$(mktemp -d);trap 'rm -rf -- "$tmp"' EXIT
node "$q/generate-replay.mjs" "$tmp/oracle.json"
python3 "$allworld/helios-archive-loader-x36/make-helios-archive-overlay.py" "$tmp/CityTileArchive.swift"
python3 "$trafficDir/make-response-probe.py" "$tmp/CityTrafficResponse.swift"
python3 "$q/../helios-session-contract-x36/make-checkpoint-overlay.py" "$tmp/CityCheckpoint.swift"
python3 "$q/make-overlays.py" "$tmp"
if [ -z "$registry" ];then
  node "$world/vehicle-traffic-qualification/tests/generate-traffic-oracle.mjs" "$tmp/registry.json" "$tmp/components.json"
  registry="$tmp/registry.json"
fi
src=("$tmp/CityTileArchive.swift" "$tmp/CityTrafficResponse.swift" "$tmp/CityCheckpoint.swift" "$tmp/CityGreenStart.swift" "$tmp/CityVehicleSession.swift" "$tmp/ReplayChecks.swift" "$allworld/traffic-only-terrain-x36/CityTrafficOnlyTerrain.swift")
for f in contact/CityContact vehicle-traffic-qualification/CityTrafficRegistry vehicle-recover-transition/CityRecoverTransition vehicle-support/CityVehicleSupport vehicle-motion/CityVehicleMotion vehicle-controls/CityVehicleControls vehicle-tyres/CityVehicleTyres vehicle-wall-response/CityGroundedWallResponse vehicle-street-response/CityStreetResponse; do
  src+=("$world/$f.swift")
done
for f in math/PassReferenceTrig integration/{PassMotion,PassMotionData.generated} assists/{PassAssists,PassAssistData.generated} PassDrivetrain StockPassData.generated TickClock tires/{PassTires,StockPassTireData.generated} suspension/{PassSuspension,PassSuspensionData.generated} session/{GroundedPassSession,PassSessionData.generated} route/{CanyonPassRoute,CanyonRouteData.generated} rail/{CanyonRailContact,StockRailData.generated}; do
  src+=("$phys/$f.swift")
done
compile(){
  swiftc -Onone -module-cache-path "$tmp/modules" -parse-as-library -swift-version 5 "${src[@]}" -o "$1"
}
run(){
  "$1" "$allworld/helios-expansion-data-x36/terrain-helios-13.json" "$tmp/oracle.json" "$registry" "$allworld/traffic-only-terrain-x36/traffic-only-elevation.bin"
}
sha256sum "$tmp/oracle.json"
compile "$tmp/replay"
if [ "$strict" = true ];then run "$tmp/replay"; exit;fi
# Audit mode qualifies the six complete slices and reproduces the one
# remaining exact checkpoint failure; it must NOT report all-green.
if run "$tmp/replay" >"$tmp/baseline.log" 2>&1;then
  cat "$tmp/baseline.log"; echo 'Unexpected full parity: review new evidence before promotion' >&2;exit 1
fi
cat "$tmp/baseline.log"
for id in 133 134 135 136 154 190;do
  grep -Fx "X36_REPLAY_ROUTE_PASS helios$id ticks=240" "$tmp/baseline.log" >/dev/null
done
grep -Fx 'X36_REPLAY_MATCHED_PREFIX helios151 ticks=239' "$tmp/baseline.log" >/dev/null
grep -Fx 'X36_CHECKPOINT_WORD helios151/240 native=bc6eda6f3ae1e8aa json=bc6eda6f3ae1e8ac js=bc6eda6f3ae1e8ac' "$tmp/baseline.log" >/dev/null
grep -F 'X36_REPLAY_SUMMARY complete=6/7 matched=1679 failures=1 ' "$tmp/baseline.log" >/dev/null
grep -Fx 'X36_REPLAY_ERROR: full session source replay not qualified' "$tmp/baseline.log" >/dev/null
echo 'X36_REPLAY_AUDIT_CONFIRMED (six qualified; known strict checkpoint counterexample remains)'
if [ "${X36_CHALLENGE_NPC_HALO:-0}" = 1 ];then
  python3 - "$tmp/CityVehicleSession.swift" <<'PYTHON'
from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text()
a="clock:prepared.time,dt:dt,window:activeWindow,trafficGround:trafficGround)"
assert s.count(a)==1
p.write_text(s.replace(a,"clock:prepared.time,dt:dt,window:activeWindow,trafficGround:nil)",1))
PYTHON
  compile "$tmp/no-halo"
  if run "$tmp/no-halo" >"$tmp/mutated.log" 2>&1;then
    cat "$tmp/mutated.log";echo 'NPC-only terrain removal survived replay' >&2;exit 1
  fi
  cat "$tmp/mutated.log"
  grep -Fx 'X36_REPLAY_REFUSAL helios136 tick=1 missingTrafficTerrain' "$tmp/mutated.log" >/dev/null
  grep -Fx 'X36_REPLAY_REFUSAL helios190 tick=1 missingTrafficTerrain' "$tmp/mutated.log" >/dev/null
  echo 'X36_REPLAY_NPC_HALO_MUTATION_CAUGHT'
fi
