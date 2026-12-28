#!/bin/sh
# Portable actual-source host by default; Apple SDK/actual Metal gates
# require an independently qualified Apple host with Xcode.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
metal="$here/..";terrain="$metal/..";world="$terrain/../../world"
mode=${1:---cpu-only};case "$mode" in --cpu-only|--ios-sdk|--metal) ;; *) exit 2;; esac
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT HUP INT TERM
node "$metal/translate-stock.mjs" --check
node "$here/stock-source-oracle.mjs" "$tmp/textures" "$tmp/oracle.json"
set -- "$world/CityTileArchive.swift" "$terrain/CityTerrainPack.swift" "$metal/CityStockTerrainContract.swift" "$here/StockTerrainFixture.swift"
swiftc -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY "$@" "$here/StockTerrainHostChecks.swift" -o "$tmp/host"
"$tmp/host" "$terrain/fixtures" "$tmp/textures" "$tmp/oracle.json"
if [ "$mode" = --ios-sdk ]; then
  sdk=$(xcrun --sdk iphoneos --show-sdk-path)
  xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios16.0 -sdk "$sdk" "$@" "$metal/NativeCityStockTerrainMetal.swift"
  xcrun --sdk iphoneos metal -fno-fast-math -c "$metal/CityStockTerrain.metal" -o "$tmp/terrain-ios.air"
  echo 'CITY_TERRAIN_STOCK_IOS_SDK_PASS actual Apple compilation, not GPU readback'
elif [ "$mode" = --metal ]; then
  swiftc -O -swift-version 5 -parse-as-library "$@" "$metal/NativeCityStockTerrainMetal.swift" "$here/StockTerrainMetalChecks.swift" -o "$tmp/metal"
  xcrun --sdk macosx metal -fno-fast-math -c "$metal/CityStockTerrain.metal" -o "$tmp/terrain.air"
  xcrun --sdk macosx metallib "$tmp/terrain.air" -o "$tmp/terrain.metallib"
  "$tmp/metal" "$terrain/fixtures" "$tmp/textures" "$tmp/oracle.json" "$tmp/terrain.metallib"
fi
