#!/bin/sh
# Canonical source data export, independent old X27 source oracle and actual native pack loader.
set -eu
[ "$#" = 0 ] || exit 2
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
world="$here/../.."; physics="$world/../../core/physics"
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT HUP INT TERM; ulimit -c 0 || true
node "$here/../export-street-mesh.mjs" --check "$tmp/pack"
node "$world/vehicle-street-visual-qualification/tests/generate-street-visual-oracle.mjs" "$tmp/oracle.json"
python3 "$here/check-source-geometry.py" "$tmp/pack" "$tmp/oracle.json"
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
swiftc -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library "$@" "$here/../CityStreetMeshPack.swift" "$here/CityStreetMeshChecks.swift" -o "$tmp/checks"
"$tmp/checks" "$tmp/pack" "$world/fixtures/HeliosOrbitalTiles.json" "$tmp/oracle.json"
