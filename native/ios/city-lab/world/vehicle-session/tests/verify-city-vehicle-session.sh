#!/bin/sh
# Independent full grounded native stock City feedback vs untouched JS.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
world="$here/../.."
physics="$world/../../core/physics"
tmp=$(mktemp -d)
trap 'rm -f "$tmp/oracle.json" "$tmp/checks" "$tmp/west.json" "$tmp/registry.json" "$tmp/traffic-component-oracle.json"; rmdir "$tmp"' EXIT
fixture="$world/fixtures/HeliosOrbitalTiles.json"
if [ "${1:-}" = "--west" ] || [ "${1:-}" = "--traffic" ] || [ "${1:-}" = "--green-start" ] || [ "${1:-}" = "--checkpoint" ] || [ "${1:-}" = "--recover" ]; then
  node "$world/west-qualification/tests/export-west-archive.mjs" "$tmp/west.json"
  fixture="$tmp/west.json"
fi
if [ "${1:-}" = "--traffic" ] || [ "${1:-}" = "--green-start" ] || [ "${1:-}" = "--checkpoint" ] || [ "${1:-}" = "--recover" ]; then
  node "$world/vehicle-traffic-qualification/tests/generate-traffic-oracle.mjs" "$tmp/registry.json" "$tmp/traffic-component-oracle.json"
fi
node "$here/generate-session-oracle.mjs" "$tmp/oracle.json" "$@"
swiftc -O -swift-version 5 -parse-as-library "$world/vehicle-recover-transition/CityRecoverTransition.swift" "$world/vehicle-checkpoint/CityCheckpoint.swift" "$world/vehicle-green-start/CityGreenStart.swift" "$world/vehicle-traffic-qualification/CityTrafficRegistry.swift" "$world/vehicle-traffic-qualification/CityTrafficResponse.swift" \
  "$world/vehicle-street-response/CityStreetResponse.swift" \
  "$world/vehicle-wall-response/CityGroundedWallResponse.swift" \
  "$world/CityTileArchive.swift" "$world/contact/CityContact.swift" "$world/vehicle-support/CityVehicleSupport.swift" \
  "$world/vehicle-motion/CityVehicleMotion.swift" "$world/vehicle-controls/CityVehicleControls.swift" "$world/vehicle-tyres/CityVehicleTyres.swift" \
  "$physics/math/PassReferenceTrig.swift" "$physics/integration/PassMotion.swift" "$physics/integration/PassMotionData.generated.swift" \
  "$physics/assists/PassAssists.swift" "$physics/assists/PassAssistData.generated.swift" "$physics/PassDrivetrain.swift" "$physics/StockPassData.generated.swift" "$physics/TickClock.swift" \
  "$physics/tires/PassTires.swift" "$physics/tires/StockPassTireData.generated.swift" "$physics/suspension/PassSuspension.swift" "$physics/suspension/PassSuspensionData.generated.swift" \
  "$physics/session/GroundedPassSession.swift" "$physics/session/PassSessionData.generated.swift" "$physics/route/CanyonPassRoute.swift" "$physics/route/CanyonRouteData.generated.swift" \
  "$physics/rail/CanyonRailContact.swift" "$physics/rail/StockRailData.generated.swift" "$here/../CityVehicleSession.swift" "$here/CityVehicleSessionChecks.swift" -o "$tmp/checks"
if [ "${1:-}" = "--traffic" ] || [ "${1:-}" = "--green-start" ] || [ "${1:-}" = "--checkpoint" ] || [ "${1:-}" = "--recover" ]; then
  "$tmp/checks" "$fixture" "$tmp/oracle.json" "$@" "$tmp/registry.json" "$world/fixtures/HeliosOrbitalTiles.json"
elif [ "${1:-}" = "--west" ]; then
  "$tmp/checks" "$fixture" "$tmp/oracle.json" "$@" "$world/fixtures/HeliosOrbitalTiles.json"
else
  "$tmp/checks" "$fixture" "$tmp/oracle.json" "$@"
fi
