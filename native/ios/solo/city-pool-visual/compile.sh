#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")" && pwd)"
graph="${1:?Build51 graph}"
physics="${2:?pool-physics projected directory}"
names=(CityTileArchive CityTrafficResponse CityCheckpoint CityGreenStart CityVehicleSession CityTrafficOnlyTerrain CityContact CityTrafficRegistry CityRecoverTransition CityVehicleSupport CityVehicleMotion CityVehicleControls CityVehicleTyres CityGroundedWallResponse CityStreetResponse CityShelterLedger Node24RelaxationExp CityFullHeightStore CityHeliosAdmission TidalAirControls TidalFlightTyres TidalSignedMotion CityVehiclePose CityAdvancedVehiclePoseBinding CityAdvancedChaseCamera CityAdvancedChaseWorld CityChaseCamera CityChaseWorld NativeRendererMath CityTerrainVisualResource CityTerrainVisualSelection CityAsterionSourcePalette CityPoolVisualSupport CitySourceTerrainConstant)
names+=(PassReferenceTrig PassMotion PassMotionData.generated PassAssists PassAssistData.generated PassDrivetrain StockPassData.generated TickClock PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated GroundedPassSession PassSessionData.generated CanyonPassRoute CanyonRouteData.generated CanyonRailContact StockRailData.generated)
# Only project the exact immutable shelter definitions consumed by the physics
# ledger. Exclude unrelated visual mesh transformation methods from the host.
python3 - "$graph/CityFacadeDynamic.swift" "$root/CityFacadeShadeProjection.swift" <<'PYTHON'
import hashlib,sys,pathlib
a=pathlib.Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(a).hexdigest()=="b6555b079236e0f21edd4d6e9cbb862310fcddcb14b67cf30c645acbef9fb9c6"
a=a.decode()
e=a[a.index("enum CityFacadeDynamicError:"):a.index("struct CityFacadeMatrix")]
sh=a[a.index("    struct Shade {"):a.index("    struct Tag:Equatable")]
pathlib.Path(sys.argv[2]).write_text("import Foundation\n"+e+"enum CityFacadeDynamic {\n"+sh+"}\n")
PYTHON
# Only project the already verified constant referenced by the live palette.
python3 - "$graph/CityStockTerrainContract.swift" "$root/visual/CitySourceTerrainConstant.swift" <<'PYTHON'
import pathlib,sys
s=pathlib.Path(sys.argv[1]).read_text()
a=s[s.index("    static let maximumClearHeliosFourTileSubmerged:Float="):].splitlines()[0]
pathlib.Path(sys.argv[2]).write_text("enum CityStockTerrainUniforms {\n"+a+"\n}\n")
PYTHON
src=("$root/CityFacadeShadeProjection.swift")
for f in "${names[@]}"; do if [[ -f "$root/visual/$f.swift" ]]; then src+=("$root/visual/$f.swift"); elif [[ -f "$physics/$f.swift" ]]; then src+=("$physics/$f.swift"); else src+=("$graph/$f.swift"); fi; done
"${SWIFTC:-swiftc}" -D HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW -D HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE -O -whole-module-optimization -parse-as-library -swift-version 5 "${src[@]}" "$root/VisualProbe.swift" -o "$root/probe"
