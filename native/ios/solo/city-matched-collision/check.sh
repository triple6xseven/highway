#!/usr/bin/env bash
# Actual matched physical cache/contact owner, sealed old41 only; scratch.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "${1:?Pinned store/projection repository}" && pwd)
owner=$(cd "${2:?Original source PIN repository}" && pwd)
graph=$(cd "${3:?Exact hardened41 graph}" && pwd)
component=$(realpath "${4:?Qualified CitySourceCollisionResidency.swift fixture}")
goldenJS=$(realpath "${5:?Original direct source-golden.mjs fixture}")
coll=$(cd "${6:?Packed collision.bin/collision.json root}" && pwd)
assets=$(cd "${7:?Actual hardened41 resources}" && pwd)
modules=$(cd "${8:?Pinned npm node_modules}" && pwd)
work=$(mktemp -d "${TMPDIR:-/tmp}/city-matched-collision.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
pin=9c9b6057e748332cb172de3b7a96a4158debb9c6
[[ $(git -C "$owner" rev-parse "$pin:src") == b6ee798ba74c022ec92094864d083bbe56fb7cd1 ]]
[[ $(git -C "$owner" rev-parse "$pin:package-lock.json") == ea006c1f6ec0842d75eb99599d9b1864d3e0a434 ]]
[[ $(node --version) == v24.24.0 ]]
mkdir "$work/original"
git -C "$owner" archive "$pin" src package.json package-lock.json | tar -xf - -C "$work/original"
ln -s "$modules" "$work/original/node_modules"
python3 "$here/make-candidate.py" "$repo" "$graph" "$component" "$work/graph"
python3 - "$work" "$coll" "$assets" "$modules" "$goldenJS" <<'PY'
from pathlib import Path
import hashlib,sys,json
W,C,A,M,JS=map(Path,sys.argv[1:]);G=W/'graph';sha=lambda b:hashlib.sha256(b).hexdigest();files={p.name:sha(p.read_bytes())for p in G.iterdir()}
assert len(files)==347 and sha((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode())=='284519e5085e936783dbe7b74685516da62cea865776d6f44fc20a9209242bc0'
assert sha(JS.read_bytes())=='17692d69b3c777233e4b063804273403a0e548922939e00cbf8f8006d2b1d74f'
assert json.loads((M/'three/package.json').read_text())['version']=='0.187.0'
for p,h in [(C/'collision.bin','891fdd5f3ea9117d4f81c0d7b79fd572d0085e34dff1720ea6164f06accb56ed'),(C/'collision.json','64ed390baf2db1f2df44d612d9bc46c82f7246e9727bca11ce198051fb0c5cc6'),(A/'CityHeliosPhysicalAssetsX44/terrain-asterion-41.json','3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69'),(A/'CityFullHeightStoreV1/height.bin','0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a'),(A/'CityFullHeightStoreV1/height.json','2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42')]:assert sha(p.read_bytes())==h,p
b=(G/'CityFacadeDynamic.swift').read_bytes();assert sha(b)=='b6555b079236e0f21edd4d6e9cbb862310fcddcb14b67cf30c645acbef9fb9c6';a=b.decode();e=a[a.index('enum CityFacadeDynamicError:'):a.index('struct CityFacadeMatrix')];sh=a[a.index('    struct Shade {'):a.index('    struct Tag:Equatable')];(W/'FacadeShadeProjection.swift').write_text('import Foundation\n'+e+'enum CityFacadeDynamic {\n'+sh+'}\n')
PY
node "$goldenJS" "$work/original" "$work/golden.json"
flags=(-D HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE -D HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE -D HIGHWAY_CITY_EXPANDED_41_SCOPE_QUALIFICATION)
# No new collision types even in the default compilation source subset;
# verifies skipped candidate declarations and original contact code path.
"${SWIFTC:-swiftc}" -typecheck -swift-version 5 "${flags[@]}" "$work/graph/"{CityTileArchive,CityFullHeightStore,CityContact,CityShelterLedger}.swift "$work/FacadeShadeProjection.swift"
printf '%s\n' 'CITY_MATCHED_PHYSICAL_DEFAULT_TYPECHECK_PASS noCollisionSources=true noCandidateFlag=true'
testSwift="$here/MatchedChecks.swift"; [[ -f "$testSwift" ]] || testSwift="$testSwift.txt"
cp "$testSwift" "$work/MatchedChecks.swift"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -parse-as-library -swift-version 5 "${flags[@]}" -D HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE \
 "$work/graph/"{CityTileArchive,CityFullHeightStore,CityContact,CityShelterLedger,CityFullCollisionStore,CityCollisionSourceProjection,CitySourceCollisionResidency}.swift \
 "$work/FacadeShadeProjection.swift" "$work/MatchedChecks.swift" -o "$work/matched-check"
"$work/matched-check" "$assets" "$coll" "$work/golden.json" "$work"
