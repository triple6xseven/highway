#!/bin/sh
# Independent canonical shader component host and real Apple SDK/Metal gate.
# --four-tile-prepare of verify-live-clear-material.sh produces input files.
set -eu
mode=${1:---cpu-only};prepared=${2:-};case "$mode" in --cpu-only|--ios-sdk|--metal) ;; *) exit 2;; esac
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
frame="$here/../..";world="$frame/../world";terrain="$frame/terrain";stock="$terrain/metal"
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT HUP INT TERM;ulimit -c 0 || true
set -- "$world/CityTileArchive.swift" "$terrain/CityTerrainPack.swift" "$stock/CityStockTerrainContract.swift" "$stock/tests/StockTerrainFixture.swift"
if [ "$mode" = --ios-sdk ];then
 sdk=$(xcrun --sdk iphoneos --show-sdk-path)
 xcrun --sdk iphoneos swiftc -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios16.0 -sdk "$sdk" "$@" "$stock/NativeCityStockTerrainMetal.swift"
 xcrun --sdk iphoneos metal -fno-fast-math -c "$stock/CityStockTerrain.metal" -o "$tmp/ios.air"
 echo 'CITY_FOUR_TILE_CLEAR_SHADER_IOS_SDK_PASS actual Apple source and stock shader compile, no GPU/app claim'
else
 test -n "$prepared"
 test "$(shasum -a 256 "$prepared/clear-four-tile.json" | awk '{print $1}')" = e0379cd2d624b8dd5d1c85b882d03700243d09ff1a754c4e5b1fe688358095f1
 test "$(shasum -a 256 "$prepared/four-tile-probe.metal" | awk '{print $1}')" = 6300951ceb32b9a8b5fec26bc972b58dc0685f974ad84f849aae51263c9c5731
 if [ "$mode" = --cpu-only ];then
   swiftc -O -module-cache-path "$tmp/modules" -parse-as-library -swift-version 5 -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY "$@" "$here/FourTileShaderFixture.swift" "$here/FourTileShaderHostChecks.swift" -o "$tmp/host"
   "$tmp/host" "$prepared/clear-four-tile.json"
 else
   test "$(uname -s)" = Darwin
   swiftc -O -module-cache-path "$tmp/modules" -parse-as-library -swift-version 5 "$@" "$stock/NativeCityStockTerrainMetal.swift" "$here/FourTileShaderFixture.swift" "$here/FourTileShaderMetalChecks.swift" -o "$tmp/metal"
   xcrun --sdk macosx metal -fno-fast-math -c "$prepared/four-tile-probe.metal" -o "$tmp/clear.air"
   xcrun --sdk macosx metallib "$tmp/clear.air" -o "$tmp/clear.metallib"
   "$tmp/metal" "$terrain/fixtures" "$prepared/textures" "$prepared/stock.json" "$prepared/clear-four-tile.json" "$tmp/clear.metallib"
 fi
fi
