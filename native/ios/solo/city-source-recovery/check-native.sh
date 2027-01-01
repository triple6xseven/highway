#!/usr/bin/env bash
# Real immutable contact-owner math probe. No actual player/scene or travel.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
owner=$(cd "${1:?Pinned OWNER repository}" && pwd)
graph=$(cd "${2:?Exact hardened41 graph}" && pwd)
modules=$(cd "${3:?Pinned npm node_modules}" && pwd)
assets=$(cd "${4:?Actual hardened41 resource root}" && pwd)
work=$(mktemp -d "${TMPDIR:-/tmp}/city-native-recovery.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
pin=9c9b6057e748332cb172de3b7a96a4158debb9c6
[[ $(git -C "$owner" rev-parse "$pin:src") == b6ee798ba74c022ec92094864d083bbe56fb7cd1 ]]
[[ $(git -C "$owner" rev-parse "$pin:package-lock.json") == ea006c1f6ec0842d75eb99599d9b1864d3e0a434 ]]
[[ $(node --version) == v24.24.0 ]]
mkdir "$work/original"
git -C "$owner" archive "$pin" src package.json package-lock.json | tar -xf - -C "$work/original"
ln -s "$modules" "$work/original/node_modules"
python3 "$here/make-candidate.py" "$graph" "$work/graph"
node "$here/source-golden.mjs" "$work/original" "$work/golden.json"
python3 - "$work" "$assets" "$modules" <<'PY'
from pathlib import Path
import hashlib,sys,json
W,A,M=map(Path,sys.argv[1:]);G=W/'graph';sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha((A/'CityHeliosPhysicalAssetsX44/terrain-asterion-41.json').read_bytes())=='3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69'
assert sha((A/'CityFullHeightStoreV1/height.bin').read_bytes())=='0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a'
assert sha((A/'CityFullHeightStoreV1/height.json').read_bytes())=='2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42'
assert json.loads((M/'three/package.json').read_text())['version']=='0.187.0'
b=(G/'CityVehicleSupport.swift').read_bytes();assert sha(b)=='31f41a8844b7273f86b3ef25e89d1826ee6372e4847621d74a4cfa42599d1e3a';a=b.decode();(W/'VehicleSupportValueProjection.swift').write_text(a[:a.index('struct CityWheelPatchMemory:')])
b=(G/'CityFacadeDynamic.swift').read_bytes();assert sha(b)=='b6555b079236e0f21edd4d6e9cbb862310fcddcb14b67cf30c645acbef9fb9c6';a=b.decode();e=a[a.index('enum CityFacadeDynamicError:'):a.index('struct CityFacadeMatrix')];sh=a[a.index('    struct Shade {'):a.index('    struct Tag:Equatable')];(W/'FacadeShadeProjection.swift').write_text('import Foundation\n'+e+'enum CityFacadeDynamic {\n'+sh+'}\n')
PY
testSwift="$here/NativeHairpinChecks.swift"; [[ -f "$testSwift" ]] || testSwift="$testSwift.txt"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -parse-as-library -swift-version 5 \
 -D HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE -D HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE -D HIGHWAY_CITY_EXPANDED_41_SCOPE_QUALIFICATION -D HIGHWAY_CITY_RECOVERY_SOURCE_SEARCH_CANDIDATE \
 "$work/graph/"{CityTileArchive,CityFullHeightStore,CityContact,CityShelterLedger,CityCheckpoint,CityRecoverySourceKernel,PassReferenceTrig}.swift \
 "$work/VehicleSupportValueProjection.swift" "$work/FacadeShadeProjection.swift" "$testSwift" -o "$work/native-hairpin"
"$work/native-hairpin" "$assets" "$work/golden.json"
