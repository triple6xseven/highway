#!/bin/sh
# Actual pinned City.step + original signed free motion math; no native City
# force stage, runtime activation, complete route, Apple or device claim.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
world="$here/../.."
physics="$world/../../core/physics"
tmp=$(mktemp -d)
trap 'rm -f "$tmp/oracle.json" "$tmp/checks"; rmdir "$tmp"' EXIT
node "$here/generate-motion-oracle.mjs" "$tmp/oracle.json"
swiftc -O -swift-version 5 -parse-as-library "$world/CityTileArchive.swift" "$world/contact/CityContact.swift" "$world/vehicle-support/CityVehicleSupport.swift" \
  "$physics/math/PassReferenceTrig.swift" "$physics/integration/PassMotion.swift" "$physics/integration/PassMotionData.generated.swift" \
  "$physics/assists/PassAssists.swift" "$physics/assists/PassAssistData.generated.swift" \
  "$here/../CityVehicleMotion.swift" "$here/CityVehicleMotionChecks.swift" -o "$tmp/checks"
"$tmp/checks" "$world/fixtures/HeliosOrbitalTiles.json" "$tmp/oracle.json"
