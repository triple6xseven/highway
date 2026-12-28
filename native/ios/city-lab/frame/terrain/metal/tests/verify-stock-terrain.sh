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
# Compile-time negative control: no module-visible constructor can mint
# certificates from arbitrary same-size, short or reordered Data arrays.
cat > "$tmp/forgery.swift" <<'SWIFT'
import Foundation
func forge(_ fields:[CityStockTerrainTextures.Field])->CityStockTerrainTextures {
    CityStockTerrainTextures(fields:fields)
}
SWIFT
if swiftc -typecheck -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY "$@" "$tmp/forgery.swift" > "$tmp/forgery.log" 2>&1; then
  echo 'Unverified texture certificate was constructible' >&2; exit 1
fi
grep -q "'CityStockTerrainTextures' initializer is inaccessible due to 'private' protection level" "$tmp/forgery.log" || { cat "$tmp/forgery.log" >&2; exit 1; }
echo 'CITY_STOCK_TERRAIN_CONSTRUCTOR_NEGATIVE_PASS arbitrary field manifests cannot mint certificates'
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
