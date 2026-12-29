#!/usr/bin/env bash
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
out="${1:?pass a fresh scenery output directory}"
[[ ! -e "$out" ]] || { echo "existing output; refusing overwrite" >&2; exit 1; }
scratch="$(mktemp -d)"
trap 'rm -rf "$scratch"' EXIT
node "$HERE/original-oracle.mjs" "$scratch/route"
node "$HERE/bake-scenery.mjs" "$out"
node "$HERE/scenery-oracle.mjs" "$scratch/scenery-oracle.json"
route=("$HERE/SoloHighwayRoute.swift" "$HERE/SoloHighwayTraffic.swift")
scenery=("$HERE/SoloHighwaySceneryAssets.swift" "$HERE/SoloHighwaySceneryPlan.swift" "$HERE/SoloHighwayLifePlan.swift")
if [[ "$(uname -s)" == Darwin ]]; then
  xcrun --sdk iphoneos swiftc -swift-version 5 -target arm64-apple-ios16.0 -sdk "$(xcrun --sdk iphoneos --show-sdk-path)" -module-cache-path "$scratch/ios-cache" -parse-as-library -emit-module -module-name SoloHighway "${route[@]}" "${scenery[@]}" "$HERE/SoloHighwayAwards.swift" -o "$scratch/SoloHighway.swiftmodule"
  echo SOLO_HIGHWAY_IPHONEOS_SDK_PASS
  flags=()
else
  flags=(-use-ld=lld)
fi
swiftc -O -module-cache-path "$scratch/cache" "${flags[@]}" "${route[@]}" "$HERE/SoloHighwayAwards.swift" "$HERE/SoloHighwayChecks.swift" -o "$scratch/route-check"
"$scratch/route-check" "$scratch/route"
swiftc -O -module-cache-path "$scratch/cache" "${flags[@]}" "${route[@]}" "${scenery[@]}" "$HERE/SoloHighwaySceneryChecks.swift" -o "$scratch/scenery-check"
"$scratch/scenery-check" "$out" "$scratch/scenery-oracle.json" "${@:2}"
