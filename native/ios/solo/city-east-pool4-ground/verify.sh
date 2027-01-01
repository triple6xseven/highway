#!/usr/bin/env bash
# Exact selected pool4 support with every candidate collision query retained.
# This is a private host test, not a product wall/flight activation.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
g=$1; owner=$2; prior=$3; full=$4; cooked=$5; physical=$6; repo=$7; previous=$8; stage=$9
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT
pin=9c9b6057e748332cb172de3b7a96a4158debb9c6
test "$(git -C "$owner" rev-parse "$pin:src")" = b6ee798ba74c022ec92094864d083bbe56fb7cd1
mkdir "$temp/pin";git -C "$owner" archive "$pin" src | tar -xf - -C "$temp/pin"
printf '{"type":"module"}\n' >"$temp/pin/package.json"
node "$stage/digital-route.mjs" "$temp/pin" "$temp/road.json"
node "$here/route.mjs" "$temp/pin" "$temp/road.json" "$temp/pool.json"
node "$here/departure.mjs" "$temp/pin" "$temp/pool.json" "$temp/departure.json"
python3 -B - "$temp" <<'PY'
import hashlib,pathlib,sys
d=pathlib.Path(sys.argv[1])
for name,sha in [('road.json','cde6cd52c27408e5a4ce27758e9f10926a019adb32266eed76b019a7a96544ff'),('pool.json','b6002e283dbd2e01f59bd78a77925deeb72c69edcfd0a111eb528c6bb1177cc0'),('departure.json','7a033ff9c01754fcb43d17b8d60d2ef744f43fc2adb2afdd2a300bac5ca56de9')]:
 assert hashlib.sha256((d/name).read_bytes()).hexdigest()==sha,name
PY
python3 -B "$previous/export.py" "$full/collision-source.json" "$prior" "$full/height.bin" "$temp/east172.json"
python3 -B "$previous/overlay.py" "$g" "$temp/graph"
python3 -B "$here/overlay.py" "$temp/graph/CityGroundedWallResponse.swift" "$temp/pool-wall.swift"
python3 -B - "$g/CityFacadeDynamic.swift" "$temp/graph/HostFacade.swift" <<'PY'
import hashlib,sys,pathlib
a=pathlib.Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(a).hexdigest()=="b6555b079236e0f21edd4d6e9cbb862310fcddcb14b67cf30c645acbef9fb9c6"
a=a.decode()
e=a[a.index("enum CityFacadeDynamicError:"):a.index("struct CityFacadeMatrix")]
sh=a[a.index("    struct Shade {"):a.index("    struct Tag:Equatable")]
pathlib.Path(sys.argv[2]).write_text("import Foundation\n"+e+"enum CityFacadeDynamic {\n"+sh+"}\n")
PY
names=(CityTileArchive CityTrafficResponse CityCheckpoint CityGreenStart CityVehicleSession CityTrafficOnlyTerrain CityContact CityTrafficRegistry CityRecoverTransition CityVehicleSupport CityVehicleMotion CityVehicleControls CityVehicleTyres CityGroundedWallResponse CityStreetResponse CityShelterLedger Node24RelaxationExp CityFullHeightStore CityHeliosAdmission)
names+=(PassReferenceTrig PassMotion PassMotionData.generated PassAssists PassAssistData.generated PassDrivetrain StockPassData.generated TickClock PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated GroundedPassSession PassSessionData.generated CanyonPassRoute CanyonRouteData.generated CanyonRailContact StockRailData.generated)
src=("$temp/graph/HostFacade.swift")
for f in "${names[@]}"; do
 if [[ "$f" == CityGroundedWallResponse ]]; then src+=("$temp/pool-wall.swift")
 elif [[ -f "$temp/graph/$f.swift" ]]; then src+=("$temp/graph/$f.swift")
 else src+=("$g/$f.swift"); fi
done
"${SWIFTC:-swiftc}" -D HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW -D HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE -D HIGHWAY_CITY_POOL4_CLEAR_HOST -O -whole-module-optimization -parse-as-library -swift-version 5 -use-ld=lld -module-cache-path "$temp/modules" "${src[@]}" "$repo/native/ios/solo/city-full-collision-store/CityFullCollisionStore.swift" "$repo/native/ios/solo/city-collision-projection/CityCollisionSourceProjection.swift" "$here/RouteChecks.swift" -o "$temp/check"
"$temp/check" "$prior" "$temp/east172.json" "$full" "$cooked" "$physical" "$temp/departure.json"
