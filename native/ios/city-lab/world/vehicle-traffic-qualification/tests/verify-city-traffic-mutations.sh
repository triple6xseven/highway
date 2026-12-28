#!/bin/sh
# Semantic negative controls; compiler failures are not mutant detections.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
world="$here/../..";physics="$world/../../core/physics"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
node "$here/generate-traffic-oracle.mjs" "$tmp/registry.json" "$tmp/oracle.json"
node "$world/west-qualification/tests/export-west-archive.mjs" "$tmp/west.json"
python3 - "$here/.." "$tmp" <<'PY'
import sys
from pathlib import Path
root=Path(sys.argv[1]);out=Path(sys.argv[2])
registry=(root/'CityTrafficRegistry.swift').read_text();response=(root/'CityTrafficResponse.swift').read_text()
mutants={
 'untouched':None,
 'skip-registry-lock':('registry','data.count==Self.payloadBytes,CityArchiveDigest.hex(data)==Self.sourceSHA256','data.count==Self.payloadBytes'),
 'stale-time-cache':('registry','abs(time-$0)>Self.windowSeconds','abs(time-$0)>Self.windowSeconds*2'),
 'wrong-truck-jolt':('response','(truck ? 1.32:0.89)','0.89'),
 'wrong-moving-hide-expiry':('response','if clock<h.hiddenUntil[id]','if clock<=h.hiddenUntil[id]'),
 'no-parked-occupancy-extension':('response','h.parkedUntil[id]=clock+0.25','h.parkedUntil[id]=until'),
 'wrong-pass-cooldown':('response','clock-h.last[id]<9','clock-h.last[id]<7'),
 'wrong-burst-fifo':('response','if h.bursts.count==6','if h.bursts.count==7'),
 'wrong-pass-direction-limit':('response','sameDirection ? 1.12:0.60','sameDirection ? 0.60:0.60'),
 'substitute-player-ground':('response','window.baseHeight(x:car.x,z:sample.at)','window.baseHeight(x:b.x,z:b.z)'),
 'ignore-traffic-state-revision':('response','candidate.stateRevision==revision,',''),
}
for name,edit in mutants.items():
 reg,resp=registry,response
 if edit:
  who,a,b=edit;code=reg if who=='registry' else resp
  assert code.count(a)==1,(name,'mutation target drift')
  code=code.replace(a,b)
  if who=='registry':reg=code
  else:resp=code
 (out/(name+'-registry.swift')).write_text(reg)
 (out/(name+'-response.swift')).write_text(resp)
PY
for name in untouched skip-registry-lock stale-time-cache wrong-truck-jolt wrong-moving-hide-expiry no-parked-occupancy-extension wrong-pass-cooldown wrong-burst-fifo wrong-pass-direction-limit substitute-player-ground ignore-traffic-state-revision; do
  swiftc -O -swift-version 5 -parse-as-library "$world/CityTileArchive.swift" "$world/contact/CityContact.swift" "$world/vehicle-support/CityVehicleSupport.swift" \
    "$physics/math/PassReferenceTrig.swift" "$physics/integration/PassMotion.swift" "$physics/integration/PassMotionData.generated.swift" \
    "$tmp/$name-registry.swift" "$tmp/$name-response.swift" "$here/CityTrafficChecks.swift" -o "$tmp/checks"
  if "$tmp/checks" "$tmp/registry.json" "$tmp/west.json" "$tmp/oracle.json" >"$tmp/result" 2>&1; then
    [ "$name" = untouched ] || { echo "MUTANT SURVIVED: $name";cat "$tmp/result";exit 1; }
    cat "$tmp/result"
  else
    [ "$name" != untouched ] || { cat "$tmp/result";exit 1; }
    grep -q '^FAIL:' "$tmp/result" || { cat "$tmp/result";exit 1; }
    echo "$name: $(cat "$tmp/result")"
  fi
done
