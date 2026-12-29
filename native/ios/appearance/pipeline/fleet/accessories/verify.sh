#!/usr/bin/env bash
# Requires the already qualified stock artifact (do not repeat its tests).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
out="${1:?pass a fresh output directory}"
stock="${2:?pass a qualified stock-fleet output directory}"
[[ ! -e "$out" ]] || { echo "existing output; refusing overwrite" >&2; exit 1; }
scratch="$(mktemp -d)"
trap 'rm -rf "$scratch"' EXIT
node "$HERE/bake-fleet-accessories.mjs" "$out"
node "$HERE/source-oracle.mjs" "$out" "$scratch/oracle.json" "$stock"
sources=("$HERE/../../../BodyKitSelection.swift" "$HERE/../FleetStockResources.swift" "$HERE/FleetAccessoryResources.swift" "$HERE/FleetAccessoryMetal.swift")
if [[ "$(uname -s)" == Darwin ]]; then
  xcrun --sdk iphoneos swiftc -swift-version 5 -sdk "$(xcrun --sdk iphoneos --show-sdk-path)" -target arm64-apple-ios16.0 -parse-as-library -emit-module -module-name FleetAccessory -module-cache-path "$scratch/ios-cache" "${sources[@]}" -o "$scratch/FleetAccessory.swiftmodule"
  echo FLEET_ACCESSORY_IPHONEOS_SDK_PASS
  swiftc -O -module-cache-path "$scratch/cache" "${sources[@]}" "$HERE/FleetAccessoryChecks.swift" -o "$scratch/check"
else
  swiftc -O -module-cache-path "$scratch/cache" -use-ld=lld "${sources[@]}" "$HERE/FleetAccessoryChecks.swift" -o "$scratch/check"
fi
"$scratch/check" "$out" "$stock" "$scratch/oracle.json" "${@:3}"
