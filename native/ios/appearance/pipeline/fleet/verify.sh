#!/usr/bin/env bash
# The deliverable is the fresh output directory (fleet.json + meshes/*.bin).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
out="${1:?pass a fresh output directory}"
[[ ! -e "$out" ]] || { echo "existing output; refusing overwrite" >&2; exit 1; }
scratch="$(mktemp -d)"
trap 'rm -rf "$scratch"' EXIT
node "$HERE/bake-fleet.mjs" "$out"
node "$HERE/source-oracle.mjs" "$out"
src=("$HERE/FleetStockResources.swift" "$HERE/FleetStockMetal.swift")
if [[ "$(uname -s)" == Darwin ]]; then
  xcrun --sdk iphoneos swiftc -sdk "$(xcrun --sdk iphoneos --show-sdk-path)" -target arm64-apple-ios16.0 -parse-as-library -emit-module -module-name FleetStock "${src[@]}" -o "$scratch/FleetStock.swiftmodule"
  echo FLEET_STOCK_IPHONEOS_SDK_PASS
  xcrun --sdk macosx swiftc -O "${src[@]}" "$HERE/FleetStockChecks.swift" -o "$scratch/check"
else
  swiftc -O -module-cache-path "$scratch/modulecache" -use-ld=lld "${src[@]}" "$HERE/FleetStockChecks.swift" -o "$scratch/check"
fi
"$scratch/check" "$out" "${@:2}"
