#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")"&&pwd)"; original="$1";overlay="$2"
names=(CityTileArchive CityTrafficResponse CityCheckpoint CityGreenStart CityVehicleSession CityTrafficOnlyTerrain CityContact CityTrafficRegistry CityRecoverTransition CityVehicleSupport CityVehicleMotion CityVehicleControls CityVehicleTyres CityGroundedWallResponse CityStreetResponse CityShelterLedger Node24RelaxationExp CityFullHeightStore CityHeliosAdmission CityRouteStopEvidence CityFullGroundSampler)
names+=(PassReferenceTrig PassMotion PassMotionData.generated PassAssists PassAssistData.generated PassDrivetrain StockPassData.generated TickClock PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated GroundedPassSession PassSessionData.generated CanyonPassRoute CanyonRouteData.generated CanyonRailContact StockRailData.generated)
python3 - "$original/CityFacadeDynamic.swift" "$overlay/HostFacade.swift" <<'PY'
import hashlib,sys,pathlib
a=pathlib.Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(a).hexdigest()=="b6555b079236e0f21edd4d6e9cbb862310fcddcb14b67cf30c645acbef9fb9c6"
a=a.decode()
e=a[a.index("enum CityFacadeDynamicError:"):a.index("struct CityFacadeMatrix")]
sh=a[a.index("    struct Shade {"):a.index("    struct Tag:Equatable")]
pathlib.Path(sys.argv[2]).write_text("import Foundation\n"+e+"enum CityFacadeDynamic {\n"+sh+"}\n")
PY
src=("$overlay/HostFacade.swift")
for f in "${names[@]}"; do if [[ -f "$overlay/$f.swift" ]];then src+=("$overlay/$f.swift");else src+=("$original/$f.swift");fi;done
"${SWIFTC:-swiftc}" -D HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW -D HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE -D HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE -D HIGHWAY_CITY_EXPANDED_41_SCOPE_QUALIFICATION -Onone -whole-module-optimization -parse-as-library -swift-version 5 "${src[@]}" "$here/ShapeChecks.swift" -o "$overlay/check"
