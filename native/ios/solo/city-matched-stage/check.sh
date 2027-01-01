#!/usr/bin/env bash
# Actual selected source Stage / one matched physical cache; private host flag.
# No CI, IPA, product activation or Common/48 graph writes.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "${1:?Repository with pinned matched/cache and Stage fixtures}" && pwd)
owner=$(cd "${2:?Pinned actual OWNER checkout}" && pwd)
graph=$(cd "${3:?Exact hardened41 graph}" && pwd)
coll=$(cd "${4:?Cooked exact collision.bin/json}" && pwd)
assets=$(cd "${5:?Original prepared hardened41 resource root}" && pwd)
east=$(realpath "${6:?Exact East172 original tape}")
south=$(realpath "${7:?Exact SW205 original tape}")
mode="${8:-}"
[[ -z "$mode" || "$mode" == --negative-only ]]
work=$(mktemp -d "${TMPDIR:-/tmp}/city-matched-stage.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
prior="$repo/native/ios/solo/city-product-56/routes"
matched="$repo/native/ios/solo/city-matched-collision/make-candidate.py"
component="$repo/native/ios/solo/city-source-collision-residency/CitySourceCollisionResidency.swift"
[[ -f "$component" ]] || component="$component.txt"
python3 - "$matched" "$component" "$prior" "$coll" "$assets" "$east" "$south" <<'PY'
import pathlib,hashlib,sys
m,c,p,C,A,E,S=map(pathlib.Path,sys.argv[1:]);sha=lambda d:hashlib.sha256(d).hexdigest()
for file,h in [(m,'84d8651d007eae35ec3c0f3fa1a949118340b09b07b0ed65fc9dc5f4c2fbaf'),(c,'6afb8d139ab33b8b05aec052dfdad97ac90fed11ae1001769275d08913c87aa0'),(p/'StageChecks.swift','5d1bb9bb3c304f196121ce38c655a30c1b51fba94fd71f51c0e3eb1f0071284e'),(p/'StageHostExtension.swift.txt','61a191c638abd0f424a214e026b0d69c8c456655f4b50c980fc34ab9dcbc41e2'),(p/'compile-routes.py','ee7f600479875e56058ed4ce4044565ca35d8732536f0b869af55222616cdd50'),(C/'collision.bin','891fdd5f3ea9117d4f81c0d7b79fd572d0085e34dff1720ea6164f06accb56ed'),(C/'collision.json','64ed390baf2db1f2df44d612d9bc46c82f7246e9727bca11ce198051fb0c5cc6'),(A/'CityHeliosPhysicalAssetsX44/terrain-asterion-41.json','3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69'),(A/'CityFullHeightStoreV1/height.bin','0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a'),(A/'CityFullHeightStoreV1/height.json','2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42'),(E,'cde6cd52c27408e5a4ce27758e9f10926a019adb32266eed76b019a7a96544ff'),(S,'73625df354ea4469c8c74e8401cd5c15cfd42a2860b2e03f36f641db1f872a22')]:
 assert sha(file.read_bytes())==h,file
PY
python3 "$matched" "$repo" "$graph" "$component" "$work/matched-graph"
python3 "$here/make-stage-candidate.py" "$work/matched-graph" "$work/stage-graph"
python3 - "$work/stage-graph" <<'PY'
import pathlib,hashlib,json,sys
p=pathlib.Path(sys.argv[1]);sha=lambda b:hashlib.sha256(b).hexdigest();files={x.name:sha(x.read_bytes())for x in p.iterdir()}
assert len(files)==347 and sha((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode())=='c9c95698be13a0ef58f0a09102bd77726f2e4f77587969734ff389c3593f96da'
PY
mkdir "$work/lane" "$work/negative"
python3 "$here/compose-checks.py" "$prior/StageChecks.swift" "$work/lane/StageChecks.swift"
cp "$prior/StageHostExtension.swift.txt" "$work/lane/"
cp "$here/compile-stage.py" "$work/lane/"
# Actual whole prepared legacy resource root, copied not modified in place.
# The private candidate adds exactly the sealed collision directory sibling.
cp -a "$assets" "$work/resources"
if [[ ! -e "$work/resources/CityFullCollisionStoreV1" ]]; then
 mkdir "$work/resources/CityFullCollisionStoreV1"
 cp "$coll/"{collision.bin,collision.json} "$work/resources/CityFullCollisionStoreV1/"
fi
python3 -B "$work/lane/compile-stage.py" "$repo" "$work/stage-graph" "$owner" "$work/stage-temp"
if [[ "$mode" == --negative-only ]]; then
 "$work/stage-temp/stage" "$work/resources" "$east" "$south" "$work/negative" --negative-only | tee "$work/result.log"
else
 "$work/stage-temp/stage" "$work/resources" "$east" "$south" "$work/negative" | tee "$work/result.log"
fi
python3 - "$work/result.log" "$mode" <<'PY'
# Original exact prior output preserved byte-for-byte after removing only
# new matched-cache and loader negative evidence.
import hashlib,pathlib,sys
p=pathlib.Path(sys.argv[1]);s=p.read_bytes();old=b''.join(l for l in s.splitlines(keepends=True) if l.startswith(b'SCOPE41_'))
assert b'CITY_MATCHED_STAGE_ASSET_PASS' in s and b'CITY_MATCHED_STAGE_CORRUPT_ROUTE_PASS' in s
if sys.argv[2]=='--negative-only':
 assert not old and s.count(b'CITY_MATCHED_STAGE_CACHE_PASS')==0
 print('CITY_MATCHED_STAGE_NEGATIVE_ONLY_PASS originalReceiptNotRerun=true noNewDriveScope=true hostOnly=true')
else:
 assert hashlib.sha256(old).hexdigest()=='60914a23fd59cb4f8e677d116321b83f26327de3b42389aae3eeb1057ca51b14','prior actual Stage record changed'
 assert s.count(b'CITY_MATCHED_STAGE_CACHE_PASS')==5
 print('CITY_MATCHED_STAGE_ORIGINAL_RECEIPT_PASS previousExactSHA=60914a23fd59cb4f8e677d116321b83f26327de3b42389aae3eeb1057ca51b14 noNewDriveScope=true hostOnly=true')
PY
