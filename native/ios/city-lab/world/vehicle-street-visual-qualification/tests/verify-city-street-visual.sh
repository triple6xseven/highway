#!/bin/sh
# Actual original source CPU row capture, native owner and negative controls.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
world="$here/../.."; physics="$world/../../core/physics"
bundle=""
case $# in
  0) ;;
  2) [ "$1" = --qualified-bundle ] || exit 2; bundle=$(CDPATH= cd -- "$2" && pwd); python3 "$world/platform-qualification/qualify.py" verify-bundle "$bundle" ;;
  *) exit 2 ;;
esac
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT HUP INT TERM
node "$here/generate-street-visual-oracle.mjs" "$tmp/oracle.json"
set -- "$world/CityTileArchive.swift" "$world/contact/CityContact.swift" "$world/vehicle-support/CityVehicleSupport.swift" \
  "$world/vehicle-motion/CityVehicleMotion.swift" "$world/vehicle-controls/CityVehicleControls.swift" "$world/vehicle-tyres/CityVehicleTyres.swift" \
  "$world/vehicle-recover-transition/CityRecoverTransition.swift" "$world/vehicle-checkpoint/CityCheckpoint.swift" \
  "$world/vehicle-green-start/CityGreenStart.swift" "$world/vehicle-traffic-qualification/CityTrafficRegistry.swift" "$world/vehicle-traffic-qualification/CityTrafficResponse.swift" \
  "$world/vehicle-street-response/CityStreetResponse.swift" "$world/vehicle-wall-response/CityGroundedWallResponse.swift" "$world/vehicle-session/CityVehicleSession.swift" \
  "$physics/math/PassReferenceTrig.swift" "$physics/integration/PassMotion.swift" "$physics/integration/PassMotionData.generated.swift" \
  "$physics/assists/PassAssists.swift" "$physics/assists/PassAssistData.generated.swift" "$physics/PassDrivetrain.swift" "$physics/StockPassData.generated.swift" "$physics/TickClock.swift" \
  "$physics/tires/PassTires.swift" "$physics/tires/StockPassTireData.generated.swift" "$physics/suspension/PassSuspension.swift" "$physics/suspension/PassSuspensionData.generated.swift" \
  "$physics/session/GroundedPassSession.swift" "$physics/session/PassSessionData.generated.swift" "$physics/route/CanyonPassRoute.swift" "$physics/route/CanyonRouteData.generated.swift" \
  "$physics/rail/CanyonRailContact.swift" "$physics/rail/StockRailData.generated.swift"
swiftc -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library "$@" "$here/../CityStreetVisualQualification.swift" "$here/CityStreetVisualChecks.swift" -o "$tmp/checks"
if [ -n "$bundle" ]; then
  "$tmp/checks" "$world/fixtures/HeliosOrbitalTiles.json" "$tmp/oracle.json" "$bundle"
else
  "$tmp/checks" "$world/fixtures/HeliosOrbitalTiles.json" "$tmp/oracle.json"
fi
