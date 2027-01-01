#!/bin/bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
g="$1";owner="$2";cooked="$3";height="$4";prior="$5";physical="$6";fullStore="$7";projection="$8";work="$9"
mkdir "$work"
pin=9c9b6057e748332cb172de3b7a96a4158debb9c6
test "$(git -C "$owner" rev-parse "$pin:src")" = b6ee798ba74c022ec92094864d083bbe56fb7cd1
mkdir "$work/pin";git -C "$owner" archive "$pin" src | tar -xf - -C "$work/pin"
printf '{"type":"module"}\n' >"$work/pin/package.json"
node "$here/route.mjs" "$work/pin" "$work/route.json"
python3 -B "$here/export.py" "$height/collision-source.json" "$prior" "$height/height.bin" "$work/east.json"
python3 -B "$here/overlay.py" "$g" "$work/graph"
python3 -B - "$g/CityFacadeDynamic.swift" "$work/graph/HostFacade.swift" <<'PY'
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
src=("$work/graph/HostFacade.swift")
for f in "${names[@]}"; do
 if [[ -f "$work/graph/$f.swift" ]]; then src+=("$work/graph/$f.swift"); else src+=("$g/$f.swift"); fi
done
"${SWIFTC:-swiftc}" -D HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW -D HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE -O -whole-module-optimization -parse-as-library -swift-version 5 "${src[@]}" "$fullStore" "$projection" "$here/RouteChecks.swift" -o "$work/check"
"$work/check" "$prior" "$work/east.json" "$height" "$cooked" "$physical" "$work/route.json"
