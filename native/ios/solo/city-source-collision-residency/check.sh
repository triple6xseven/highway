#!/usr/bin/env bash
# Read-only source collision residency + actual old41 contact comparison.
# No Stage, CI, IPA, product activation or second physical owner.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "${1:?Repository with pinned collision-store/projection sources}" && pwd)
owner=$(cd "${2:?Pinned original OWNER repo}" && pwd)
graph=$(cd "${3:?Exact hardened41 graph}" && pwd)
coll=$(cd "${4:?Packed collision.bin/collision.json root}" && pwd)
assets=$(cd "${5:?Actual hardened41 resource root}" && pwd)
modules=$(cd "${6:?Pinned original npm node_modules}" && pwd)
work=$(mktemp -d "${TMPDIR:-/tmp}/city-source-collision-residency.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
pin=9c9b6057e748332cb172de3b7a96a4158debb9c6
[[ $(git -C "$owner" rev-parse "$pin:src") == b6ee798ba74c022ec92094864d083bbe56fb7cd1 ]]
[[ $(git -C "$owner" rev-parse "$pin:package-lock.json") == ea006c1f6ec0842d75eb99599d9b1864d3e0a434 ]]
[[ $(node --version) == v24.24.0 ]]
mkdir "$work/original"
git -C "$owner" archive "$pin" src package.json package-lock.json | tar -xf - -C "$work/original"
ln -s "$modules" "$work/original/node_modules"
python3 - "$repo" "$graph" "$coll" "$assets" "$modules" "$work" <<'PY'
import pathlib,hashlib,sys,json
repo,G,C,A,M,W=map(pathlib.Path,sys.argv[1:]);sha=lambda d:hashlib.sha256(d).hexdigest();files={p.name:sha(p.read_bytes()) for p in G.iterdir()}
assert len(files)==344 and sha((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode())=='cd4517fc09c7e03d6f3e9ad4d3351af7ae9c759f97f448a06db8102b80e34b22'
assert json.loads((M/'three/package.json').read_text())['version']=='0.187.0'
for p,h in [(C/'collision.bin','891fdd5f3ea9117d4f81c0d7b79fd572d0085e34dff1720ea6164f06accb56ed'),(C/'collision.json','64ed390baf2db1f2df44d612d9bc46c82f7246e9727bca11ce198051fb0c5cc6'),(A/'CityHeliosPhysicalAssetsX44/terrain-asterion-41.json','3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69'),(A/'CityFullHeightStoreV1/height.bin','0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a'),(A/'CityFullHeightStoreV1/height.json','2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42'),(repo/'native/ios/solo/city-full-collision-store/CityFullCollisionStore.swift','9521612086b9d197c060188fb4cc80455ac820b48dc66af87643a895a3ef2812'),(repo/'native/ios/solo/city-collision-projection/CityCollisionSourceProjection.swift','5affd18d530894cc9c013bd49c8ba63a963e3632f510a6bd12198bf819000bd6')]:
 assert sha(p.read_bytes())==h,p
for n,h in [('blocks','555e8bb98b107ae8b3a3dbd708f800567c400983940f7ac34290f0794b37300c'),('walls','ecf3b3fa5323e1b520a28a527859aa4c00a11714b08f329984886e7a8d4ae1f1'),('street-plan','06df30b40a82d2f08d9084a3b43f8e17957fe4cc7f4f2794e6c1bb680d5b6180'),('grid','7a09c6a3b356edd5f78479f5f57216dbbaa451d8e4ad659297410563ee13b576')]:
 assert sha((W/'original/src/city'/f'{n}.js').read_bytes())==h,n
b=(G/'CityFacadeDynamic.swift').read_bytes();assert sha(b)=='b6555b079236e0f21edd4d6e9cbb862310fcddcb14b67cf30c645acbef9fb9c6';a=b.decode();e=a[a.index('enum CityFacadeDynamicError:'):a.index('struct CityFacadeMatrix')];sh=a[a.index('    struct Shade {'):a.index('    struct Tag:Equatable')];(W/'FacadeShadeProjection.swift').write_text('import Foundation\n'+e+'enum CityFacadeDynamic {\n'+sh+'}\n')
PY
node "$here/source-golden.mjs" "$work/original" "$work/golden.json"
for name in CitySourceCollisionResidency ResidencyChecks; do p="$here/$name.swift"; [[ -f "$p" ]] || p="$p.txt"; cp "$p" "$work/$name.swift"; done
"${SWIFTC:-swiftc}" -O -whole-module-optimization -parse-as-library -swift-version 5 \
 -D HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE -D HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE -D HIGHWAY_CITY_EXPANDED_41_SCOPE_QUALIFICATION \
 "$graph/"{CityTileArchive,CityFullHeightStore,CityContact,CityShelterLedger}.swift \
 "$repo/native/ios/solo/city-full-collision-store/CityFullCollisionStore.swift" "$repo/native/ios/solo/city-collision-projection/CityCollisionSourceProjection.swift" \
 "$work/CitySourceCollisionResidency.swift" "$work/FacadeShadeProjection.swift" "$work/ResidencyChecks.swift" -o "$work/residency-check"
"$work/residency-check" "$coll" "$assets" "$work/golden.json" "$work"
