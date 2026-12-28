#!/bin/sh
# Optimized semantic negative tests, no original JS modifications.
# Every faulty variant must compile AND fail an actual source assertion.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
world="$here/../..";physics="$world/../../core/physics";session="$world/vehicle-session"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
node "$session/tests/generate-session-oracle.mjs" "$tmp/oracle.json" --recover
node "$world/west-qualification/tests/export-west-archive.mjs" "$tmp/west.json"
node "$world/vehicle-traffic-qualification/tests/generate-traffic-oracle.mjs" "$tmp/registry.json" "$tmp/traffic-component-oracle.json"
python3 - "$here/../CityRecoverTransition.swift" "$session/CityVehicleSession.swift" "$world/vehicle-support/CityVehicleSupport.swift" "$world/vehicle-wall-response/CityGroundedWallResponse.swift" "$world/vehicle-traffic-qualification/CityTrafficResponse.swift" "$tmp" <<'PY'
import sys
from pathlib import Path
src=[Path(p).read_text() for p in sys.argv[1:6]];out=Path(sys.argv[6])
names=['CityRecoverTransition.swift','CityVehicleSession.swift','CityVehicleSupport.swift','CityGroundedWallResponse.swift','CityTrafficResponse.swift']
# [reset values, current-session authority, support owner, wall validation,
# persistent traffic]. Every target is a real source integration seam.
mutants={
 'untouched':[],
 'refill-fuel':[(0,'controls.assists.tank=old.controls.assists.tank;controls.assists.empty=old.controls.assists.empty','controls.assists.empty=old.controls.assists.empty')],
 'false-empty-rearm':[(0,'controls.assists.tank=old.controls.assists.tank;controls.assists.empty=old.controls.assists.empty','controls.assists.tank=old.controls.assists.tank')],
 'rewind-odometer':[(0,'time:old.pose.time,s:old.pose.s','time:old.pose.time,s:target.s ?? 0')],
 'reset-clock':[(0,'time:old.pose.time,s:old.pose.s','time:0,s:old.pose.s')],
 'erase-wheel-words':[(2,'var next=memory;next.clear()','var next=CityWheelPatchMemory();next.clear()')],
 'drop-target-floor-binding':[(2,'selectedGround=proposed.snapshot.selectedGround.map{(floor:$0,x:proposed.x,z:proposed.z)}','selectedGround=nil')],
 'reset-traffic-ledger':[(0,'trafficHistory:traffic.resettingComboAfterRecover()','trafficHistory:CityTrafficHistory()')],
 'retain-old-combo-expiry':[(4,'var next=self;next.combo=0;next.until=0;return next','var next=self;next.combo=0;return next')],
 'retain-player-close-passes':[(0,'closePasses:0,','closePasses:old.closePasses,')],
 'reset-street-ledger':[(0,'streetHistory:old.streetHistory','streetHistory:CityStreetHistory()')],
 'reset-green-ledger':[(0,'greenStartHistory:green)','greenStartHistory:CityGreenStartHistory())')],
 # Preserve the new snapshot warp readout but leave the actual old live
 # GreenStart kernel at its prior identity: real armed-across next tick2381.
 'stale-green-warp':[(1,'greenStartKernel=nextGreen;recoveryEpoch=epoch; snapshot=next','greenStartKernel=green;recoveryEpoch=epoch; snapshot=next')],
 'wrong-protection-grant':[(0,'wall.invulnerable=2 //','wall.invulnerable=0.42 //')],
 'widen-legacy-wall-bound':[(3,'protectionLimit=allowsRecoverProtection ? 2:0.42','protectionLimit=2')],
 'erase-stale-hit-arm':[(0,'wall.impact=0;wall.impactSpeed=0;wall.scrape=0;wall.bump = -1','wall.impact=0;wall.impactSpeed=0;wall.scrape=0;wall.bump = -1;wall.hitArm=nil;wall.hitSide=nil')],
 'reuse-consumed-receipt':[(1,'greenStartKernel=nextGreen;recoveryEpoch=epoch; snapshot=next','greenStartKernel=nextGreen; snapshot=next')],
 'ignore-stale-authority':[(1,'guard acceptsRecovery(receipt,lease:token) else{throw CityRecoverError.staleReceipt}','')],
 'lose-applied-signed-zero':[(1,'x:CityTileGrid.wrap(point.x),z:CityTileGrid.wrap(point.z)','x:CityTileGrid.wrap(point.x)+0.0,z:CityTileGrid.wrap(point.z)')],
}
for name,edits in mutants.items():
 d=out/name;d.mkdir();variant=src.copy()
 for index,a,b in edits:
  assert variant[index].count(a)==1,(name,'mutation target drift',a,variant[index].count(a))
  variant[index]=variant[index].replace(a,b)
 for file,contents in zip(names,variant):(d/file).write_text(contents)
PY
# An untouched build and every actual faulty case. Prior source modes
# use the same untouched executable; no unnecessary identical compiles.
for name in untouched refill-fuel false-empty-rearm rewind-odometer reset-clock erase-wheel-words drop-target-floor-binding reset-traffic-ledger retain-old-combo-expiry retain-player-close-passes reset-street-ledger reset-green-ledger stale-green-warp wrong-protection-grant widen-legacy-wall-bound erase-stale-hit-arm reuse-consumed-receipt ignore-stale-authority lose-applied-signed-zero; do
  swiftc -O -j 4 -swift-version 5 -parse-as-library "$tmp/$name/CityRecoverTransition.swift" "$world/vehicle-checkpoint/CityCheckpoint.swift" "$world/vehicle-green-start/CityGreenStart.swift" "$world/vehicle-traffic-qualification/CityTrafficRegistry.swift" "$tmp/$name/CityTrafficResponse.swift" \
    "$world/vehicle-street-response/CityStreetResponse.swift" "$tmp/$name/CityGroundedWallResponse.swift" \
    "$world/CityTileArchive.swift" "$world/contact/CityContact.swift" "$tmp/$name/CityVehicleSupport.swift" \
    "$world/vehicle-motion/CityVehicleMotion.swift" "$world/vehicle-controls/CityVehicleControls.swift" "$world/vehicle-tyres/CityVehicleTyres.swift" \
    "$physics/math/PassReferenceTrig.swift" "$physics/integration/PassMotion.swift" "$physics/integration/PassMotionData.generated.swift" \
    "$physics/assists/PassAssists.swift" "$physics/assists/PassAssistData.generated.swift" "$physics/PassDrivetrain.swift" "$physics/StockPassData.generated.swift" "$physics/TickClock.swift" \
    "$physics/tires/PassTires.swift" "$physics/tires/StockPassTireData.generated.swift" "$physics/suspension/PassSuspension.swift" "$physics/suspension/PassSuspensionData.generated.swift" \
    "$physics/session/GroundedPassSession.swift" "$physics/session/PassSessionData.generated.swift" "$physics/route/CanyonPassRoute.swift" "$physics/route/CanyonRouteData.generated.swift" \
    "$physics/rail/CanyonRailContact.swift" "$physics/rail/StockRailData.generated.swift" "$tmp/$name/CityVehicleSession.swift" "$session/tests/CityVehicleSessionChecks.swift" -o "$tmp/checks"
  if "$tmp/checks" "$tmp/west.json" "$tmp/oracle.json" --recover "$tmp/registry.json" "$world/fixtures/HeliosOrbitalTiles.json" >"$tmp/result" 2>&1; then
    [ "$name" = untouched ] || { echo "MUTANT SURVIVED: $name";cat "$tmp/result";exit 1; }
    cat "$tmp/result"
    for prior in default tower street west traffic green-start checkpoint; do
      if [ "$prior" = default ]; then
        node "$session/tests/generate-session-oracle.mjs" "$tmp/prior.json"
        "$tmp/checks" "$world/fixtures/HeliosOrbitalTiles.json" "$tmp/prior.json"
      else
        node "$session/tests/generate-session-oracle.mjs" "$tmp/prior.json" "--$prior"
        if [ "$prior" = traffic ] || [ "$prior" = green-start ] || [ "$prior" = checkpoint ]; then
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
