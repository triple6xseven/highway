#!/bin/bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
g="$1";owner="$2";cooked="$3";height="$4";prior="$5";fullStore="$6";projection="$7";work="$8"
mkdir "$work"
pin=9c9b6057e748332cb172de3b7a96a4158debb9c6
test "$(git -C "$owner" rev-parse "$pin:src")" = b6ee798ba74c022ec92094864d083bbe56fb7cd1
mkdir "$work/pin";git -C "$owner" archive "$pin" src | tar -xf - -C "$work/pin"
printf '{"type":"module"}\n' >"$work/pin/package.json"
node "$here/capture.mjs" "$work/pin" "$work/oracle.json"
python3 -B "$here/prepare-probe.py" "$g" "$work/graph"
names=(CityTileArchive CityTrafficResponse CityCheckpoint CityGreenStart CityVehicleSession CityTrafficOnlyTerrain CityContact CityTrafficRegistry CityRecoverTransition CityVehicleSupport CityVehicleMotion CityVehicleControls CityVehicleTyres CityGroundedWallResponse CityStreetResponse CityShelterLedger Node24RelaxationExp CityFullHeightStore CityFullGroundSampler CityHeliosAdmission)
names+=(PassReferenceTrig PassMotion PassMotionData.generated PassAssists PassAssistData.generated PassDrivetrain StockPassData.generated TickClock PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated GroundedPassSession PassSessionData.generated CanyonPassRoute CanyonRouteData.generated CanyonRailContact StockRailData.generated)
src=("$work/graph/HostFacade.swift")
for f in "${names[@]}"; do
 if [[ -f "$work/graph/$f.swift" ]]; then src+=("$work/graph/$f.swift"); else src+=("$g/$f.swift"); fi
done
"${SWIFTC:-swiftc}" -D HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW -D HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE -O -whole-module-optimization -parse-as-library -swift-version 5 "${src[@]}" "$fullStore" "$projection" "$here/../CityHeliosPostContact.swift" "$here/Checks.swift" -o "$work/check"
"$work/check" "$cooked" "$height" "$prior" "$work/oracle.json"
