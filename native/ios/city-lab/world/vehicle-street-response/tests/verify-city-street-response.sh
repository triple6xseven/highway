#!/bin/sh
# Actual original local post-wheel City street response, standalone host.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
world="$here/../.."
physics="$world/../../core/physics"
tmp=$(mktemp -d)
trap 'rm -f "$tmp/oracle.json" "$tmp/checks"; rmdir "$tmp"' EXIT
node "$here/generate-street-oracle.mjs" "$tmp/oracle.json"
swiftc -O -swift-version 5 -parse-as-library "$world/CityTileArchive.swift" "$world/contact/CityContact.swift" "$world/vehicle-support/CityVehicleSupport.swift" \
  "$physics/math/PassReferenceTrig.swift" "$physics/integration/PassMotion.swift" "$physics/integration/PassMotionData.generated.swift" \
  "$physics/assists/PassAssists.swift" "$physics/assists/PassAssistData.generated.swift" \
  "$here/../CityStreetResponse.swift" "$here/CityStreetResponseChecks.swift" -o "$tmp/checks"
"$tmp/checks" "$world/fixtures/HeliosOrbitalTiles.json" "$tmp/oracle.json"
