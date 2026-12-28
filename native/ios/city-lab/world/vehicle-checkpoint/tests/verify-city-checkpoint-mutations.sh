#!/bin/sh
# Every intentionally faulty source copy must compile with real optimized
# Swift and fail a semantic assertion against the unchanged source tape.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
world="$here/../..";physics="$world/../../core/physics";session="$world/vehicle-session"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
node "$session/tests/generate-session-oracle.mjs" "$tmp/oracle.json" --checkpoint
node "$world/west-qualification/tests/export-west-archive.mjs" "$tmp/west.json"
node "$world/vehicle-traffic-qualification/tests/generate-traffic-oracle.mjs" "$tmp/registry.json" "$tmp/traffic-component-oracle.json"
python3 - "$here/../CityCheckpoint.swift" "$session/CityVehicleSession.swift" "$world/vehicle-support/CityVehicleSupport.swift" "$tmp" <<'PY'
import sys
from pathlib import Path
kernel=Path(sys.argv[1]).read_text();session=Path(sys.argv[2]).read_text();support=Path(sys.argv[3]).read_text();out=Path(sys.argv[4])
mutants={
 'untouched':([],[],[]),
 'incorrect-default-seed':([('if explicitTravel,ground.kind == .terrain','if ground.kind == .terrain')],[],[]),
 'early-speed-acquire':([('p.v>6,impact==0','p.v>5,impact==0')],[],[]),
 'early-distance-acquire':([('station-($0.s ?? station)>24','station-($0.s ?? station)>20')],[],[]),
 'incorrect-street-seed':([('if explicitTravel,ground.kind == .terrain,try window.streetDistance(x:p.x,z:p.z)<8{','if explicitTravel,ground.kind == .terrain,try window.streetDistance(x:p.x,z:p.z)<=8{')],[],[]),
 'trust-stored-point':([('norm(CityTileGrid.wrap(p.x-last.x),CityTileGrid.wrap(p.z-last.z))<88,\n           try safe(last.x,last.z)','norm(CityTileGrid.wrap(p.x-last.x),CityTileGrid.wrap(p.z-last.z))<88')],[],[]),
 'equal-cost-overwrite':([('if d<cost,try safe(x,z)','if d<=cost,try safe(x,z)')],[],[]),
 'lose-signed-zero':([('return r==0 && x.sign == .minus ? -0.0:r','return r')],[],[]),
 'incorrect-solid-margin':([],[],[('margin:2.5,lease:lease)','margin:0,lease:lease)')]),
 'fake-flat-recovery-floor':([],[],[('return try contact.floor(x:x,z:z,altitude:base,lease:lease)','return .init(y:base,gx:0,gz:0,kind:.terrain)')]),
 'skip-missing-competitive':([('let h=try floor(x,z)','let h:CityFloorSupport\n            do{h=try floor(x,z)}catch CityTileError.unavailableTile{return false}')],[],[]),
 # The candidate is complete only after traffic and StreetState. A
 # premature checkpoint publication survives the source NPC terrain
 # refusal at tick1325 and is detected through the real snapshot owner.
 'early-checkpoint-publication':([],[('        // Original TrafficPasses follows actual WheelContact','''        snapshot = CitySessionSnapshot(ticks:old.ticks,pose:old.pose,ground:old.ground,controls:old.controls,tyres:old.tyres,
            ax:old.ax,ay:old.ay,forces:old.forces,patch:old.patch,wallHistory:old.wallHistory,wallStrike:old.wallStrike,
            streetHistory:old.streetHistory,streetEffects:old.streetEffects,trafficHistory:old.trafficHistory,closePasses:old.closePasses,
            checkpointHistory:checkpoint,greenStartHistory:old.greenStartHistory)
        // Original TrafficPasses follows actual WheelContact''')],[]),
 'stale-window-receipt':([],[('receipt.windowRevision==window?.revision && ','')],[]),
 'stale-tick-receipt':([],[('receipt.ticks==snapshot.ticks && receipt.clock==snapshot.pose.time','true')],[]),
 'pause-resurrected-receipt':([],[('        if !paused && recoveryEpoch != nil{recoveryEpoch=UUID()}\n','')],[])
}
def apply(code,edits):
 for a,b in edits:
  assert code.count(a)==1,('mutation target drift',a,code.count(a));code=code.replace(a,b)
 return code
for name,(a,b,c) in mutants.items():
 d=out/name;d.mkdir()
 (d/'CityCheckpoint.swift').write_text(apply(kernel,a))
 (d/'CityVehicleSession.swift').write_text(apply(session,b))
 (d/'CityVehicleSupport.swift').write_text(apply(support,c))
PY
for name in untouched incorrect-default-seed early-speed-acquire early-distance-acquire incorrect-street-seed trust-stored-point equal-cost-overwrite lose-signed-zero incorrect-solid-margin fake-flat-recovery-floor skip-missing-competitive early-checkpoint-publication stale-window-receipt stale-tick-receipt pause-resurrected-receipt; do
  swiftc -O -j 4 -swift-version 5 -parse-as-library "$world/vehicle-recover-transition/CityRecoverTransition.swift" "$tmp/$name/CityCheckpoint.swift" "$world/vehicle-green-start/CityGreenStart.swift" "$world/vehicle-traffic-qualification/CityTrafficRegistry.swift" "$world/vehicle-traffic-qualification/CityTrafficResponse.swift" \
    "$world/vehicle-street-response/CityStreetResponse.swift" "$world/vehicle-wall-response/CityGroundedWallResponse.swift" \
    "$world/CityTileArchive.swift" "$world/contact/CityContact.swift" "$tmp/$name/CityVehicleSupport.swift" \
    "$world/vehicle-motion/CityVehicleMotion.swift" "$world/vehicle-controls/CityVehicleControls.swift" "$world/vehicle-tyres/CityVehicleTyres.swift" \
    "$physics/math/PassReferenceTrig.swift" "$physics/integration/PassMotion.swift" "$physics/integration/PassMotionData.generated.swift" \
    "$physics/assists/PassAssists.swift" "$physics/assists/PassAssistData.generated.swift" "$physics/PassDrivetrain.swift" "$physics/StockPassData.generated.swift" "$physics/TickClock.swift" \
    "$physics/tires/PassTires.swift" "$physics/tires/StockPassTireData.generated.swift" "$physics/suspension/PassSuspension.swift" "$physics/suspension/PassSuspensionData.generated.swift" \
    "$physics/session/GroundedPassSession.swift" "$physics/session/PassSessionData.generated.swift" "$physics/route/CanyonPassRoute.swift" "$physics/route/CanyonRouteData.generated.swift" \
    "$physics/rail/CanyonRailContact.swift" "$physics/rail/StockRailData.generated.swift" "$tmp/$name/CityVehicleSession.swift" "$session/tests/CityVehicleSessionChecks.swift" -o "$tmp/checks"
  if "$tmp/checks" "$tmp/west.json" "$tmp/oracle.json" --checkpoint "$tmp/registry.json" "$world/fixtures/HeliosOrbitalTiles.json" >"$tmp/result" 2>&1; then
    [ "$name" = untouched ] || { echo "MUTANT SURVIVED: $name";cat "$tmp/result";exit 1; }
    cat "$tmp/result"
    # Same exact untouched executable, all previous source gates. No
    # recompilation is necessary for the independent source tapes.
    for prior in default tower street west traffic green-start; do
      if [ "$prior" = default ]; then
        node "$session/tests/generate-session-oracle.mjs" "$tmp/prior.json"
        "$tmp/checks" "$world/fixtures/HeliosOrbitalTiles.json" "$tmp/prior.json"
      else
        node "$session/tests/generate-session-oracle.mjs" "$tmp/prior.json" "--$prior"
        if [ "$prior" = traffic ] || [ "$prior" = green-start ]; then
          "$tmp/checks" "$tmp/west.json" "$tmp/prior.json" "--$prior" "$tmp/registry.json" "$world/fixtures/HeliosOrbitalTiles.json"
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
