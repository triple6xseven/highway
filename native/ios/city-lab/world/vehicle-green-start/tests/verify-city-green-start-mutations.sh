#!/bin/sh
# Every intentionally faulty source copy must compile with real optimized
# Swift and be detected by the unchanged source gate. No compiler error
# counts as a semantic detection. Never modifies the original JS or Swift.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
world="$here/../..";physics="$world/../../core/physics";session="$world/vehicle-session"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
node "$session/tests/generate-session-oracle.mjs" "$tmp/oracle.json" --green-start
node "$world/west-qualification/tests/export-west-archive.mjs" "$tmp/west.json"
node "$world/vehicle-traffic-qualification/tests/generate-traffic-oracle.mjs" "$tmp/registry.json" "$tmp/traffic-component-oracle.json"
python3 - "$here/../CityGreenStart.swift" "$session/CityVehicleSession.swift" "$tmp" <<'PY'
import sys
from pathlib import Path
kernel=Path(sys.argv[1]).read_text();session=Path(sys.argv[2]).read_text();out=Path(sys.argv[3])
# Pure stage and integration mutants deliberately separate. Source direct
# tests disprove threshold errors; full feedback detects missing result,
# wrong owner clock/authority, missing persisted history and earlier tank.
mutants={
 'untouched':([],[]),
 'early-arm':([('now-at>0.34','now-at>0.25')],[]),
 'no-false-start':([('p.v>0.81 || p.boost>0.35','p.v>0.81')],[]),
 'late-reward':([('since>0.77','since>0.80')],[]),
 'skip-cooldown':([('if now<next.until{return result()}','if false{return result()}')],[]),
 'incorrect-full-threshold':([('p.tank>0.996','p.tank>=0.996')],[]),
 'incorrect-pedal-threshold':([('p.boost>0.31 && p.brake<0.28','p.boost>=0.31 && p.brake<0.28')],[]),
 'wrong-cross-phase':([('Self.signalAt(now,delay:site.delay,across:across)','Self.signalAt(now,delay:site.delay,across:false)')],[]),
 'drop-reward':([],[('nextControls.assists.tank=receipt.tank;nextControls.assists.empty=receipt.empty','nextControls.assists.empty=receipt.empty')]),
 'drop-history':([],[('greenStartHistory:green)','greenStartHistory:old.greenStartHistory)')]),
 'wrong-stage-clock':([],[('history:before,clock:clock,dt:dt)','history:before,clock:old.pose.time,dt:dt)')]),
 'unqualified-signal-start':([],[('guard greenStartPolicy == .qualifiedLocalStock else{throw CityGreenStartError.unsupportedScope}','break')]),
 # If GreenStart read pre-traffic tank, its unchanged result would also
 # incorrectly erase the actual independent source clean-pass reward.
 'pre-traffic-tank':([],[('tank:nextControls.assists.tank,empty:nextControls.assists.empty)','tank:control.state.assists.tank,empty:control.state.assists.empty)')])
}
def apply(code,edits):
 for a,b in edits:
  assert code.count(a)==1,('mutation target drift',a,code.count(a));code=code.replace(a,b)
 return code
for name,(a,b) in mutants.items():
 d=out/name;d.mkdir()
 (d/'CityGreenStart.swift').write_text(apply(kernel,a));(d/'CityVehicleSession.swift').write_text(apply(session,b))
PY
for name in untouched early-arm no-false-start late-reward skip-cooldown incorrect-full-threshold incorrect-pedal-threshold wrong-cross-phase drop-reward drop-history wrong-stage-clock unqualified-signal-start pre-traffic-tank; do
  swiftc -O -j 4 -swift-version 5 -parse-as-library "$world/vehicle-recover-transition/CityRecoverTransition.swift" "$world/vehicle-checkpoint/CityCheckpoint.swift" "$tmp/$name/CityGreenStart.swift" "$world/vehicle-traffic-qualification/CityTrafficRegistry.swift" "$world/vehicle-traffic-qualification/CityTrafficResponse.swift" \
    "$world/vehicle-street-response/CityStreetResponse.swift" "$world/vehicle-wall-response/CityGroundedWallResponse.swift" \
    "$world/CityTileArchive.swift" "$world/contact/CityContact.swift" "$world/vehicle-support/CityVehicleSupport.swift" \
    "$world/vehicle-motion/CityVehicleMotion.swift" "$world/vehicle-controls/CityVehicleControls.swift" "$world/vehicle-tyres/CityVehicleTyres.swift" \
    "$physics/math/PassReferenceTrig.swift" "$physics/integration/PassMotion.swift" "$physics/integration/PassMotionData.generated.swift" \
    "$physics/assists/PassAssists.swift" "$physics/assists/PassAssistData.generated.swift" "$physics/PassDrivetrain.swift" "$physics/StockPassData.generated.swift" "$physics/TickClock.swift" \
    "$physics/tires/PassTires.swift" "$physics/tires/StockPassTireData.generated.swift" "$physics/suspension/PassSuspension.swift" "$physics/suspension/PassSuspensionData.generated.swift" \
    "$physics/session/GroundedPassSession.swift" "$physics/session/PassSessionData.generated.swift" "$physics/route/CanyonPassRoute.swift" "$physics/route/CanyonRouteData.generated.swift" \
    "$physics/rail/CanyonRailContact.swift" "$physics/rail/StockRailData.generated.swift" "$tmp/$name/CityVehicleSession.swift" "$session/tests/CityVehicleSessionChecks.swift" -o "$tmp/checks"
  if "$tmp/checks" "$tmp/west.json" "$tmp/oracle.json" --green-start "$tmp/registry.json" "$world/fixtures/HeliosOrbitalTiles.json" >"$tmp/result" 2>&1; then
    [ "$name" = untouched ] || { echo "MUTANT SURVIVED: $name";cat "$tmp/result";exit 1; }
    cat "$tmp/result"
    # Same actual optimized untouched executable, independent original
    # source regression tapes. Avoid recompiling identical sources five
    # more times; defaults and earlier opt-ins stay fully qualified.
    for prior in default tower street west traffic; do
      if [ "$prior" = default ]; then
        node "$session/tests/generate-session-oracle.mjs" "$tmp/prior.json"
        "$tmp/checks" "$world/fixtures/HeliosOrbitalTiles.json" "$tmp/prior.json"
      else
        node "$session/tests/generate-session-oracle.mjs" "$tmp/prior.json" "--$prior"
        if [ "$prior" = traffic ]; then
          "$tmp/checks" "$tmp/west.json" "$tmp/prior.json" --traffic "$tmp/registry.json" "$world/fixtures/HeliosOrbitalTiles.json"
        elif [ "$prior" = west ]; then
          "$tmp/checks" "$tmp/west.json" "$tmp/prior.json" --west "$world/fixtures/HeliosOrbitalTiles.json"
        else
          "$tmp/checks" "$world/fixtures/HeliosOrbitalTiles.json" "$tmp/prior.json" "--$prior"
        fi
      fi
    done
  else
    [ "$name" != untouched ] || { cat "$tmp/result";exit 1; }
    grep -q '^FAIL:' "$tmp/result" || { cat "$tmp/result";exit 1; }
    echo "$name: $(cat "$tmp/result")"
  fi
done
