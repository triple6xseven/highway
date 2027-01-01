#!/usr/bin/env bash
# Independent source/host qualification only. No CI, live Stage or IPA.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
# selected Swift graph, git source owner, full collision cooked, full height,
# old Combined41 archive, storage owner Swift, actual camera resources,
# previous exact CitySourceWallBroadphase.swift (do not duplicate it).
g=$1; owner=$2; cooked=$3; height=$4; combined41=$5; fullStore=$6; visual=$7; broadphase=$8
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT
pin=9c9b6057e748332cb172de3b7a96a4158debb9c6
test "$(git -C "$owner" rev-parse "$pin:src")" = b6ee798ba74c022ec92094864d083bbe56fb7cd1
mkdir "$tmp/pin";git -C "$owner" archive "$pin" src | tar -xf - -C "$tmp/pin"
printf '{"type":"module"}\n' >"$tmp/pin/package.json"
node --max-old-space-size=4096 "$here/capture.mjs" "$tmp/pin" "$tmp/oracle" "$tmp/CityProfiledRockProof.generated.swift"
cmp "$tmp/CityProfiledRockProof.generated.swift" "$here/CityProfiledRockProof.generated.swift"
node "$here/full-order-witness.mjs" "$tmp/pin" "$tmp/oracle" "$tmp/order-witness.json"
python3 -B - "$tmp/oracle" "$tmp/order-witness.json" "$g" "$combined41" "$fullStore" "$broadphase" <<'PY'
import hashlib,pathlib,sys,json
oracle,order,g,archive,store,broad=map(pathlib.Path,sys.argv[1:])
def sha(file):return hashlib.sha256(file.read_bytes()).hexdigest()
assert sha(oracle/'files.json')=="1bae22dbc2579554a03e31f2644831f7ff4f8ac37d1b8dc43ee60821a5ff454a"
for row in json.loads((oracle/'files.json').read_bytes()):assert sha(oracle/row['name'])==row['sha256'],row['name']
assert sha(order)=="30ce55a8f60d713ec086474f801daa3604487ca0122858c14ecb81d5abdeb456"
assert sha(archive)=="3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69"
assert sha(store)=="9521612086b9d197c060188fb4cc80455ac820b48dc66af87643a895a3ef2812"
assert sha(broad)=="ec5a1ebddc3fec7326d6ac782b7b6f8697f492a14be0582ed0398d8e0543e53f"
pins={'CityTileArchive':'9147f9134dfe1439ca908dbb6d011e34c76bb435abc0fa4766497296e808010a',
'CityContact':'26981ea2102fc6b8bb7420eb5cb845cad90dc6d7783cd3010d2b631b32cee5d5',
'CityFullHeightStore':'5f246d6a7d7ef5ecaffc8d2105e885999eeb982f36bea4da544375f8ba92de78',
'CityFullGroundSampler':'9d8fa08e03e80389fddb0d1e48b45af10dde4008aff764319eb0277e93b67d95',
'CityAdvancedChaseWorld':'02ab96a406cc13ba22b0ecd984e9f3610588262e2ee03e2ece8f18fea4611b86',
'CityChaseWorld':'fa19df03721481094ea1ec459224147e0e2a19662369ed2be4a5614eca0e8f90',
'CityTerrainVisualResource':'5a3dc6b2a305bfaf309cb87fbeb0a3fc299d37f17d88f1180434974aac5f9204',
'CityTerrainVisualSelection':'4d14b23f18f8cb21695935ab311de677726e9ef1449b6f13b90bdef43b32ef35',
'CityShelterLedger':'82b60ca141a866daeb7c8e0034ccb36b9797a7b7531761c9f8ca13e8daeae629'}
for name,wanted in pins.items():assert sha(g/(name+'.swift'))==wanted,name
PY
python3 -B "$here/prepare-probe.py" "$g" "$tmp/overlay"
flags=(-D HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW -D HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE -D HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE -D HIGHWAY_CITY_EXPANDED_41_SCOPE_QUALIFICATION -O -whole-module-optimization -parse-as-library -swift-version 5 -use-ld=lld -module-cache-path "$tmp/modules")
src=("$tmp/overlay/HostFacade.swift" "$tmp/overlay/CityGroundedWallResponse.swift")
for f in CityTileArchive CityFullHeightStore CityContact CityShelterLedger CityVehicleSupport PassReferenceTrig PassSuspension PassSuspensionData.generated GroundedPassSession PassSessionData.generated PassMotion PassMotionData.generated PassAssists PassAssistData.generated PassDrivetrain StockPassData.generated PassTires StockPassTireData.generated TickClock CanyonPassRoute CanyonRouteData.generated CanyonRailContact StockRailData.generated; do src+=("$g/$f.swift"); done
"${SWIFTC:-swiftc}" "${flags[@]}" -D PROFILED_ROCK_WALL_CHECK "${src[@]}" "$fullStore" "$here/CityProfiledRockProof.generated.swift" "$here/CityProfiledRockContact.swift" "$broadphase" "$here/Oracle.swift" "$here/Checks.swift" -o "$tmp/check"
"$tmp/check" "$cooked" "$height" "$combined41" "$tmp/oracle"
src=("$tmp/overlay/HostFacade.swift")
for f in CityTileArchive CityFullHeightStore CityFullGroundSampler CityContact CityShelterLedger PassReferenceTrig CityChaseWorld CityAdvancedChaseWorld CityTerrainVisualResource CityTerrainVisualSelection; do src+=("$g/$f.swift"); done
"${SWIFTC:-swiftc}" "${flags[@]}" "${src[@]}" "$fullStore" "$here/CityProfiledRockProof.generated.swift" "$here/CityProfiledRockContact.swift" "$here/Oracle.swift" "$here/CameraFloorChecks.swift" -o "$tmp/camera-check"
"$tmp/camera-check" "$visual" "$height" "$cooked" "$tmp/oracle"
