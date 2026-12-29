#!/usr/bin/env bash
# Check the actual unmodified session and its kernels. Optional arguments:
# existing source-sealed terrain-west.json and traffic-registry.json.
set -eu
caller=$PWD
mutation=false
if [ "${1:-}" = --challenge-window-aba ]; then mutation=true; shift; fi
cd "$(dirname "$0")"
here=$PWD
world=$(cd ../../world && pwd)
phys=$(cd ../../../core/physics && pwd)
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
if [ "$#" = 0 ]; then
  node "$world/west-qualification/tests/export-west-archive.mjs" "$tmp/west.json"
  node "$world/vehicle-traffic-qualification/tests/generate-traffic-oracle.mjs" "$tmp/registry.json" "$tmp/oracle.json"
  set -- "$tmp/west.json" "$tmp/registry.json"
fi
[ "$#" = 2 ] || { echo 'supply both sealed packages or neither' >&2; exit 2; }
terrain=$1
registry=$2
case "$terrain" in /*) ;; *) terrain="$caller/$terrain";; esac
case "$registry" in /*) ;; *) registry="$caller/$registry";; esac
src=()
for f in CityTileArchive contact/CityContact vehicle-traffic-qualification/CityTrafficRegistry vehicle-traffic-qualification/CityTrafficResponse vehicle-green-start/CityGreenStart vehicle-checkpoint/CityCheckpoint vehicle-recover-transition/CityRecoverTransition vehicle-support/CityVehicleSupport vehicle-motion/CityVehicleMotion vehicle-controls/CityVehicleControls vehicle-tyres/CityVehicleTyres vehicle-wall-response/CityGroundedWallResponse vehicle-street-response/CityStreetResponse vehicle-session/CityVehicleSession; do
  if [ "$mutation" = true ] && [ "$f" = vehicle-session/CityVehicleSession ]; then
    # Mutate a disposable copy only. Cache IDs may return to their old
    # values; the absence of the window revision must be detectable.
    python3 - "$world/$f.swift" "$tmp/CityVehicleSession.swift" <<'PYTHON'
import sys
from pathlib import Path
s=Path(sys.argv[1]).read_text()
a="receipt.windowRevision==window?.revision && "
assert s.count(a)==1, "production ABA guard drift; re-audit"
Path(sys.argv[2]).write_text(s.replace(a,"",1))
PYTHON
    src+=("$tmp/CityVehicleSession.swift")
  else
    src+=("$world/$f.swift")
  fi
done
for f in math/PassReferenceTrig integration/{PassMotion,PassMotionData.generated} assists/{PassAssists,PassAssistData.generated} PassDrivetrain StockPassData.generated TickClock tires/{PassTires,StockPassTireData.generated} suspension/{PassSuspension,PassSuspensionData.generated} session/{GroundedPassSession,PassSessionData.generated} route/{CanyonPassRoute,CanyonRouteData.generated} rail/{CanyonRailContact,StockRailData.generated}; do
  src+=("$phys/$f.swift")
done
swiftc -module-cache-path "$tmp/modules" -Onone -swift-version 5 -parse-as-library "${src[@]}" "$here/SessionBoundaryChecks.swift" -o "$tmp/session"
if [ "$mutation" = true ]; then
  if "$tmp/session" "$terrain" "$registry" >"$tmp/output" 2>&1; then
    echo 'ABA mutation survived' >&2; exit 1
  fi
  grep -Fx 'X36_SESSION_FAIL: cache ABA on switch' "$tmp/output"
  echo 'X36_SESSION_ABA_MUTATION_CAUGHT'
else
  "$tmp/session" "$terrain" "$registry"
fi
