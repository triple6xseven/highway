#!/bin/sh
# Source-only traffic stage, no app/stage/production integration.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
world="$here/../..";physics="$world/../../core/physics"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
node "$here/generate-traffic-oracle.mjs" "$tmp/registry.json" "$tmp/oracle.json"
node "$world/west-qualification/tests/export-west-archive.mjs" "$tmp/west.json"
swiftc -O -swift-version 5 -parse-as-library "$world/CityTileArchive.swift" "$world/contact/CityContact.swift" "$world/vehicle-support/CityVehicleSupport.swift" \
  "$physics/math/PassReferenceTrig.swift" "$physics/integration/PassMotion.swift" "$physics/integration/PassMotionData.generated.swift" \
  "$here/../CityTrafficRegistry.swift" "$here/../CityTrafficResponse.swift" "$here/CityTrafficChecks.swift" -o "$tmp/checks"
"$tmp/checks" "$tmp/registry.json" "$tmp/west.json" "$tmp/oracle.json"
