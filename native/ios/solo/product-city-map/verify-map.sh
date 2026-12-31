#!/usr/bin/env bash
set -euo pipefail
owner="$1"; work="$2"
mkdir -p "$work"
lane=native/ios/solo/product-city-map
node "$lane/generate-map.mjs" "$owner" --check "$work/oracle.json"
swiftc -parse-as-library -module-cache-path "$work/modules" "$lane/NativeCityMap.swift" "$lane/NativeCityMapSource.generated.swift" "$lane/MapChecks.swift" -o "$work/map-checks"
"$work/map-checks" "$work/oracle.json"
