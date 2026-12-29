#!/bin/bash
# Real original source data + actual Swift CPU replay; separate Apple gate.
set -euo pipefail
[[ $# == 7 ]] || { echo 'source witness, parked pack, moving pack, advanced physical root, raw Recover, raw traffic, original material vectors' >&2;exit 2; }
here=$(cd "$(dirname "$0")"&&pwd);world="$here/..";city="$world/..";frame="$city/frame";terrain="$frame/terrain";root=$(cd "$city/../../.."&&pwd)
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT;ulimit -c 0 || true
seal(){ [[ $(sha256sum "$1" | cut -d' ' -f1) == "$2" ]] || { echo "foreign source $1" >&2;exit 1; }; }
seal "$1" 0e423276cc219e2c0ce69660b169c060e0b772244326c93187ae7b41aee09964
seal "$2" 8a177794423acdd734d37be4207833069ba61d934d49fde99b09d0dfa59123e2
seal "$3" a01b06fb18c402a0ad8b674b703c1da0f919d97078edd2cbff12008a21f081fe
seal "$4/traffic-registry.json" 913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5
seal "$4/terrain-west.json" f17ff239611eabd97d7ceef571ca8fabcc092ccad175f6f329d72f3c4a0cbba8
seal "$5" 02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7
seal "$6" 89a5a27000d55ed32570e2de880e89102016fcc0bee93dcafdc796aa472d81d0
seal "$7" f89eab56e91dd80545950b7f63bb5c98560b9da27bc26cbfc9837cf37f97e79c
files=()
while read -r sha rel;do
 [[ "$rel" == */vehicle-session/tests/CityVehicleSessionChecks.swift ]] && continue
 seal "$root/$rel" "$sha";files+=("$root/$rel")
done < "$world/platform-qualification/swift-sha256.txt"
[[ ${#files[@]} == 32 ]]
files+=("$world/vehicle-traffic-visual-qualification/CityTrafficVisualAuthority.swift" "$world/vehicle-traffic-mesh-qualification/CityTrafficMeshArchive.swift" "$terrain/CityTerrainPack.swift" "$terrain/metal/CityStockTerrainContract.swift" "$terrain/visual-context-selection/CityTerrainVisualSelection.swift" "$terrain/visual-context-resource/CityTerrainVisualResource.swift" "$terrain/visual-context-draw/CityTerrainContextDrawPlan.swift" "$here/CityParkedTrafficArchive.swift" "$here/CityParkedTrafficPlan.swift")
prod="$here/CityParkedTrafficAuthority.swift"
if [[ ${HIGHWAY_PARKED_APPLE_SDK:-0} == 1 ]];then
 echo 'Use verify-order.sh for the actual typed ordered Apple SDK seam.' >&2;exit 2
fi
compile(){ "${SWIFTC:-swiftc}" -O -j4 -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules" -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY "${files[@]}" "$1" "$here/ParkedTrafficChecks.swift" -o "$tmp/check"; }
if [[ ${HIGHWAY_X34_PARKED_MUTANTS:-1} != only ]];then compile "$prod";"$tmp/check" "$@";fi
if [[ ${HIGHWAY_X34_PARKED_MUTANTS:-1} != 0 ]];then
 python3 - "$prod" "$tmp" <<'PY'
from pathlib import Path
import sys
s=Path(sys.argv[1]).read_text();d=Path(sys.argv[2])
mutants=[('groupBoundary','slot.z-z))>range','slot.z-z))>=range',1),('hideInclusive','parkedUntil[id]>clock','parkedUntil[id]>=clock',1),('wrongAnchor','SIMD4(Float(px),Float(car.y),Float(pz),1)','SIMD4(Float(px),Float(car.y+0.81),Float(pz),1)',1),('noFrustum','if query.planes.contains(where:{p in p.x*px+p.y*(car.y+0.81)+p.z*pz+p.c < -3.4}){continue}','if false{continue}',1),('staleCapture','current==f.sequence,','',1)]
for n,a,b,c in mutants:
    assert s.count(a)==c,n;(d/(n+'.swift')).write_text(s.replace(a,b))
PY
 for n in groupBoundary hideInclusive wrongAnchor noFrustum staleCapture;do
  compile "$tmp/$n.swift"
  if "$tmp/check" "$@" >"$tmp/$n.log" 2>&1;then echo "compiled mutant admitted $n" >&2;exit 1;fi
  case "$n" in groupBoundary|hideInclusive|noFrustum) pattern='actual original source parked IDs/order';;wrongAnchor) pattern='actual original parked matrix words';;staleCapture) pattern='superseded parked source accepted';;esac
  grep -Fq "$pattern" "$tmp/$n.log" || { cat "$tmp/$n.log" >&2;exit 1; };echo "X34 compiled negative PASS $n"
 done
fi
