#!/usr/bin/env bash
# Exact original source-only qualification. No production scope/lease change.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
g=$1; owner=$2; cooked=$3; height=$4; combined41=$5; fullStore=$6; visual=$7
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
pin=9c9b6057e748332cb172de3b7a96a4158debb9c6
test "$(git -C "$owner" rev-parse "$pin:src")" = b6ee798ba74c022ec92094864d083bbe56fb7cd1
mkdir "$tmp/pin";git -C "$owner" archive "$pin" src | tar -xf - -C "$tmp/pin"
printf '{"type":"module"}\n' >"$tmp/pin/package.json"
node "$here/capture.mjs" "$tmp/pin" "$tmp/oracle.json" "$tmp/CityNullRockProof.generated.swift"
cmp "$tmp/CityNullRockProof.generated.swift" "$here/CityNullRockProof.generated.swift"
python3 -B - "$tmp/oracle.json" "$g" "$combined41" "$fullStore" <<'PY'
import hashlib,pathlib,sys
oracle,g,archive,store=map(pathlib.Path,sys.argv[1:])
assert hashlib.sha256(oracle.read_bytes()).hexdigest()=="91da7065b889bd41fb8a660eb639cf3fb797555aba51c5d5d642ae58a7aac794"
assert hashlib.sha256(archive.read_bytes()).hexdigest()=="3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69"
assert hashlib.sha256(store.read_bytes()).hexdigest()=="9521612086b9d197c060188fb4cc80455ac820b48dc66af87643a895a3ef2812"
pins={
'CityTileArchive':'9147f9134dfe1439ca908dbb6d011e34c76bb435abc0fa4766497296e808010a',
'CityContact':'26981ea2102fc6b8bb7420eb5cb845cad90dc6d7783cd3010d2b631b32cee5d5',
'CityFullHeightStore':'5f246d6a7d7ef5ecaffc8d2105e885999eeb982f36bea4da544375f8ba92de78',
'CityFullGroundSampler':'9d8fa08e03e80389fddb0d1e48b45af10dde4008aff764319eb0277e93b67d95',
'CityAdvancedChaseWorld':'02ab96a406cc13ba22b0ecd984e9f3610588262e2ee03e2ece8f18fea4611b86',
'CityChaseWorld':'fa19df03721481094ea1ec459224147e0e2a19662369ed2be4a5614eca0e8f90',
'CityTerrainVisualResource':'5a3dc6b2a305bfaf309cb87fbeb0a3fc299d37f17d88f1180434974aac5f9204',
'CityTerrainVisualSelection':'4d14b23f18f8cb21695935ab311de677726e9ef1449b6f13b90bdef43b32ef35',
'CityShelterLedger':'82b60ca141a866daeb7c8e0034ccb36b9797a7b7531761c9f8ca13e8daeae629'
}
for name,wanted in pins.items():
 assert hashlib.sha256((g/(name+'.swift')).read_bytes()).hexdigest()==wanted,name

PY
# Scope identity and actual wall impulse source are independently pinned
# by the current graph overlay generator.
python3 -B "$here/prepare-probe.py" "$g" "$tmp/overlay"
flags=(-D HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW -D HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE -D HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE -D HIGHWAY_CITY_EXPANDED_41_SCOPE_QUALIFICATION -O -whole-module-optimization -parse-as-library -swift-version 5 -use-ld=lld -module-cache-path "$tmp/modules")
src=("$tmp/overlay/HostFacade.swift" "$tmp/overlay/CityGroundedWallResponse.swift")
for f in CityTileArchive CityFullHeightStore CityContact CityShelterLedger CityVehicleSupport PassReferenceTrig PassSuspension PassSuspensionData.generated GroundedPassSession PassSessionData.generated PassMotion PassMotionData.generated PassAssists PassAssistData.generated PassDrivetrain StockPassData.generated PassTires StockPassTireData.generated TickClock CanyonPassRoute CanyonRouteData.generated CanyonRailContact StockRailData.generated; do src+=("$g/$f.swift"); done
"${SWIFTC:-swiftc}" "${flags[@]}" "${src[@]}" "$fullStore" "$here/CityNullRockProof.generated.swift" "$here/CityNullProfileRockContact.swift" "$here/CitySourceWallBroadphase.swift" "$here/Checks.swift" -o "$tmp/check"
"$tmp/check" "$cooked" "$height" "$combined41" "$tmp/oracle.json"
src=("$tmp/overlay/HostFacade.swift")
for f in CityTileArchive CityFullHeightStore CityFullGroundSampler CityContact CityShelterLedger PassReferenceTrig CityChaseWorld CityAdvancedChaseWorld CityTerrainVisualResource CityTerrainVisualSelection; do src+=("$g/$f.swift"); done
"${SWIFTC:-swiftc}" "${flags[@]}" "${src[@]}" "$fullStore" "$here/CityNullRockProof.generated.swift" "$here/CityNullProfileRockContact.swift" "$here/CameraFloorChecks.swift" -o "$tmp/camera-check"
"$tmp/camera-check" "$visual" "$height" "$cooked" "$tmp/oracle.json"
