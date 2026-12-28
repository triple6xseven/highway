#!/bin/sh
# Deliberately faulty existing-session copies. Every case must compile; a
# compiler failure is not a detection. Original source never modified.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
world="$here/../..";physics="$world/../../core/physics";session="$world/vehicle-session"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
node "$session/tests/generate-session-oracle.mjs" "$tmp/oracle.json" --traffic
node "$world/west-qualification/tests/export-west-archive.mjs" "$tmp/west.json"
node "$world/vehicle-traffic-qualification/tests/generate-traffic-oracle.mjs" "$tmp/registry.json" "$tmp/traffic-component-oracle.json"
python3 - "$session/CityVehicleSession.swift" "$tmp" <<'PY'
import sys
from pathlib import Path
source=Path(sys.argv[1]).read_text();out=Path(sys.argv[2])
mutants={
 'untouched':[],
 'drop-post-pass-fuel':[('nextControls.assists.tank=receipt.body.tank;nextControls.assists.empty=receipt.body.empty','nextControls.assists.empty=receipt.body.empty')],
 'discard-post-traffic-body':[('afterTraffic=receipt.body.support;trafficYaw=receipt.body.yawRate','afterTraffic=w.body;trafficYaw=receipt.body.yawRate')],
 'wrong-new-center-as-prior':[('previousX:old.pose.body.x,previousZ:old.pose.body.z,history:before','previousX:w.body.x,previousZ:w.body.z,history:before')],
 'omit-outer-combo-reset':[('history:resetCombo ? receipt.history.resettingComboAfterWallHit():receipt.history','history:receipt.history')],
 'discard-traffic-history':[('trafficHistory:traffic?.history,closePasses:closePasses','trafficHistory:old.trafficHistory,closePasses:closePasses')],
 'early-wheel-commit':[('        // Original TrafficPasses follows actual WheelContact','        _=try bridge.commitGrounded(candidate)\n        // Original TrafficPasses follows actual WheelContact'),('        _=try bridge.commitGrounded(candidate)\n        snapshot=next','        snapshot=next')],
 'wrong-stage-clock':[('clock:prepared.time,dt:dt,window:activeWindow)','clock:old.pose.time,dt:dt,window:activeWindow)')],
 'unqualified-traffic-start':[(',case .qualifiedLocal=trafficPolicy','')],
 # Actual wrong order, not a double street impulse. Resolve street before
 # traffic, carry its post-contact body into the later traffic candidate,
 # then publish the same early street ledger (rather than running twice).
 'wrong-street-before-traffic':[
  ('        var nextControls=control.state','        var nextControls=control.state\n        var earlyStreet:CityStreetReceipt?'),
  ('            let input=CityTrafficVehicleBody(support:w.body,','            earlyStreet=try streetKernel?.candidate(.init(support:w.body,yawRate:frame.yawRate,airY:settled.airY),history:old.streetHistory,time:prepared.time,dt:dt,window:activeWindow)\n            let input=CityTrafficVehicleBody(support:earlyStreet?.body.support ?? w.body,'),
  ('empty:control.state.assists.empty,closePasses:old.closePasses,yawRate:frame.yawRate)','empty:control.state.assists.empty,closePasses:old.closePasses,yawRate:earlyStreet?.body.yawRate ?? frame.yawRate)'),
  ('        if let streetKernel{\n            let receipt=try streetKernel.candidate(.init(support:afterTraffic','        if let earlyStreet{local=earlyStreet;body=afterTraffic;yawRate=trafficYaw}\n        else if let streetKernel{\n            let receipt=try streetKernel.candidate(.init(support:afterTraffic'),
 ],
 # A premature traffic publication can survive a downstream refusal even
 # if the wheel still rolls back. Detect this on the actual source tick203.
 'early-traffic-publication':[
  ('        // Original StreetState consumes the ACTUAL post-traffic body and','''        snapshot = CitySessionSnapshot(ticks:old.ticks,pose:old.pose,ground:old.ground,controls:old.controls,tyres:old.tyres,
            ax:old.ax,ay:old.ay,forces:old.forces,patch:old.patch,wallHistory:old.wallHistory,wallStrike:old.wallStrike,
            streetHistory:old.streetHistory,streetEffects:old.streetEffects,trafficHistory:traffic?.history,closePasses:closePasses)
        // Original StreetState consumes the ACTUAL post-traffic body and'''),
 ],
}
for name,edits in mutants.items():
 code=source
 for a,b in edits:
  assert code.count(a)==1,(name,'mutation target drift',a)
  code=code.replace(a,b)
 (out/(name+'.swift')).write_text(code)
PY
for name in untouched drop-post-pass-fuel discard-post-traffic-body wrong-new-center-as-prior omit-outer-combo-reset discard-traffic-history early-wheel-commit wrong-stage-clock unqualified-traffic-start wrong-street-before-traffic early-traffic-publication; do
  swiftc -O -swift-version 5 -parse-as-library "$world/vehicle-recover-transition/CityRecoverTransition.swift" "$world/vehicle-checkpoint/CityCheckpoint.swift" "$world/vehicle-green-start/CityGreenStart.swift" "$world/vehicle-traffic-qualification/CityTrafficRegistry.swift" "$world/vehicle-traffic-qualification/CityTrafficResponse.swift" \
    "$world/vehicle-street-response/CityStreetResponse.swift" "$world/vehicle-wall-response/CityGroundedWallResponse.swift" \
    "$world/CityTileArchive.swift" "$world/contact/CityContact.swift" "$world/vehicle-support/CityVehicleSupport.swift" \
    "$world/vehicle-motion/CityVehicleMotion.swift" "$world/vehicle-controls/CityVehicleControls.swift" "$world/vehicle-tyres/CityVehicleTyres.swift" \
    "$physics/math/PassReferenceTrig.swift" "$physics/integration/PassMotion.swift" "$physics/integration/PassMotionData.generated.swift" \
    "$physics/assists/PassAssists.swift" "$physics/assists/PassAssistData.generated.swift" "$physics/PassDrivetrain.swift" "$physics/StockPassData.generated.swift" "$physics/TickClock.swift" \
    "$physics/tires/PassTires.swift" "$physics/tires/StockPassTireData.generated.swift" "$physics/suspension/PassSuspension.swift" "$physics/suspension/PassSuspensionData.generated.swift" \
    "$physics/session/GroundedPassSession.swift" "$physics/session/PassSessionData.generated.swift" "$physics/route/CanyonPassRoute.swift" "$physics/route/CanyonRouteData.generated.swift" \
    "$physics/rail/CanyonRailContact.swift" "$physics/rail/StockRailData.generated.swift" "$tmp/$name.swift" "$session/tests/CityVehicleSessionChecks.swift" -o "$tmp/checks"
  if "$tmp/checks" "$tmp/west.json" "$tmp/oracle.json" --traffic "$tmp/registry.json" "$world/fixtures/HeliosOrbitalTiles.json" >"$tmp/result" 2>&1; then
    [ "$name" = untouched ] || { echo "MUTANT SURVIVED: $name";cat "$tmp/result";exit 1; }
    cat "$tmp/result"
  else
    [ "$name" != untouched ] || { cat "$tmp/result";exit 1; }
    grep -q '^FAIL:' "$tmp/result" || { cat "$tmp/result";exit 1; }
    echo "$name: $(cat "$tmp/result")"
  fi
done
