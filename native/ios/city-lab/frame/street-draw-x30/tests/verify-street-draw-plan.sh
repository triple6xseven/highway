#!/bin/sh
set -eu
[ "$#" = 3 ] || { echo 'provide composed resource root and actual source plan and contact JSON' >&2; exit 2; }
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
world="$here/../../../world"; physics="$world/../../core/physics"; terrain="$here/../../terrain"
root=$1; oracle=$2; contacts=$3; tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT HUP INT TERM; ulimit -c 0 || true
set -- "$world/CityTileArchive.swift" "$world/contact/CityContact.swift" "$world/vehicle-support/CityVehicleSupport.swift" \
  "$world/vehicle-motion/CityVehicleMotion.swift" "$world/vehicle-controls/CityVehicleControls.swift" "$world/vehicle-tyres/CityVehicleTyres.swift" \
  "$world/vehicle-recover-transition/CityRecoverTransition.swift" "$world/vehicle-checkpoint/CityCheckpoint.swift" \
  "$world/vehicle-green-start/CityGreenStart.swift" "$world/vehicle-traffic-qualification/CityTrafficRegistry.swift" "$world/vehicle-traffic-qualification/CityTrafficResponse.swift" \
  "$world/vehicle-street-response/CityStreetResponse.swift" "$world/vehicle-wall-response/CityGroundedWallResponse.swift" "$world/vehicle-session/CityVehicleSession.swift" \
  "$world/vehicle-street-visual-qualification/CityStreetVisualQualification.swift" \
  "$physics/math/PassReferenceTrig.swift" "$physics/integration/PassMotion.swift" "$physics/integration/PassMotionData.generated.swift" \
  "$physics/assists/PassAssists.swift" "$physics/assists/PassAssistData.generated.swift" "$physics/PassDrivetrain.swift" "$physics/StockPassData.generated.swift" "$physics/TickClock.swift" \
  "$physics/tires/PassTires.swift" "$physics/tires/StockPassTireData.generated.swift" "$physics/suspension/PassSuspension.swift" "$physics/suspension/PassSuspensionData.generated.swift" \
  "$physics/session/GroundedPassSession.swift" "$physics/session/PassSessionData.generated.swift" "$physics/route/CanyonPassRoute.swift" "$physics/route/CanyonRouteData.generated.swift" \
  "$physics/rail/CanyonRailContact.swift" "$physics/rail/StockRailData.generated.swift"
set -- "$@" "$world/vehicle-street-mesh-qualification/CityStreetMeshPack.swift" "$terrain/CityTerrainPack.swift" "$terrain/metal/CityStockTerrainContract.swift"
compile(){ swiftc -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY "$@"; }
compile "$@" "$here/../CityStreetDrawPlan.swift" "$here/StreetDrawPlanChecks.swift" -o "$tmp/checks"
"$tmp/checks" "$root" "$oracle" "$contacts"
# Original culling removal must fail the compiled actual source row differential.
sed 's/if u.planes.contains(where:/if false \&\& u.planes.contains(where:/' "$here/../CityStreetDrawPlan.swift" > "$tmp/mutant.swift"
compile "$@" "$tmp/mutant.swift" "$here/StreetDrawPlanChecks.swift" -o "$tmp/mutant"
if "$tmp/mutant" "$root" "$oracle" "$contacts" > "$tmp/red.log" 2>&1; then echo 'culling mutant accepted' >&2; exit 1; fi
echo 'X30 street actual compiled culling mutant rejected'
