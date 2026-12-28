#!/bin/sh
# Canonical Linux source preparation and independent real Apple SDK/GPU gates.
# --prepare produces private synthetic source-only receipts for an Apple runner.
set -eu
mode=${1:---cpu-only};case "$mode" in --cpu-only|--prepare|--ios-sdk|--metal) ;; *) exit 2;; esac
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
metal="$here/..";terrain="$metal/..";frame="$terrain/..";world="$frame/../world";composite="$frame/composite-metal";pose="$frame/vehicle-pose";chase="$frame/chase-camera"
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT HUP INT TERM;ulimit -c 0 || true
set -- "$mode" "${2:-}" "$world/CityTileArchive.swift" "$terrain/CityTerrainPack.swift" "$metal/CityStockTerrainContract.swift";mode=$1;prepared=$2;shift 2
node "$metal/translate-stock.mjs" --check
if [ "$mode" = --cpu-only ] || [ "$mode" = --prepare ];then
 test "$(uname -s)" = Linux;test "$(uname -m)" = x86_64;test "$(node -p 'process.version')" = v24.24.0
 node "$world/vehicle-session/tests/generate-session-oracle.mjs" "$tmp/session.json"
 node "$pose/tests/generate-pose-oracle.mjs" "$tmp/session.json" "$tmp/pose.json"
 node "$chase/tests/generate-chase-oracle.mjs" "$tmp/session.json" "$tmp/pose.json" "$tmp/chase.json"
 node "$composite/tests/generate-shared-chase-oracle.mjs" "$tmp/session.json" "$tmp/pose.json" "$tmp/chase.json" "$tmp/shared.json"
 node "$here/clear-submerged-source-oracle.mjs" "$tmp/shared.json" "$tmp/clear.json" "$tmp/clear-probe.metal"
 node "$here/stock-source-oracle.mjs" "$tmp/textures" "$tmp/stock.json"
 swiftc -O -module-cache-path "$tmp/modules" -parse-as-library -swift-version 5 -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY "$@" "$here/StockTerrainFixture.swift" "$here/ClearSubmergedFixture.swift" "$here/ClearSubmergedHostChecks.swift" -o "$tmp/host"
 "$tmp/host" "$tmp/clear.json"
 # Existing source texture seal/69 material probes/geometry negatives, same
 # exact original resources and default legacy qualification.
 swiftc -O -module-cache-path "$tmp/modules" -parse-as-library -swift-version 5 -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY "$@" "$here/StockTerrainFixture.swift" "$here/StockTerrainHostChecks.swift" -o "$tmp/legacy"
 "$tmp/legacy" "$terrain/fixtures" "$tmp/textures" "$tmp/stock.json"
 if [ "$mode" = --prepare ];then
   test -n "$prepared";mkdir -p "$prepared";test -z "$(ls -A "$prepared")"
   cp "$tmp/clear.json" "$tmp/clear-probe.metal" "$tmp/stock.json" "$prepared/";cp -R "$tmp/textures" "$prepared/textures"
   echo 'CITY_CLEAR_SUBMERGED_PREPARED exact synthetic source receipts for real Apple GPU, no graphics claim'
 fi
elif [ "$mode" = --ios-sdk ];then
 sdk=$(xcrun --sdk iphoneos --show-sdk-path)
 xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios16.0 -sdk "$sdk" "$@" "$metal/NativeCityStockTerrainMetal.swift"
 xcrun --sdk iphoneos metal -fno-fast-math -c "$metal/CityStockTerrain.metal" -o "$tmp/terrain-ios.air"
 echo 'CITY_CLEAR_SUBMERGED_IOS_SDK_PASS actual Apple compilation, no GPU/app claim'
else
 test "$(uname -s)" = Darwin;test -n "$prepared"
 # Exact test-only kernel constructed from verified unchanged shader body,
 # along with exact canonical Linux source fixture. No alternate provider,
 # fabricated GPU or substituted CPU readback if device is unavailable.
 test "$(shasum -a 256 "$prepared/clear-probe.metal" | awk '{print $1}')" = 179d919e9357bd3ac1e43611287f3ef06fce06db830fdd626dc1dd133f42137a
 test "$(shasum -a 256 "$prepared/clear.json" | awk '{print $1}')" = ed0269c4d9d42cb015322e7b9b4f34ee89ec4509433cef6dbd59f8934e6ad81f
 swiftc -O -module-cache-path "$tmp/modules" -parse-as-library -swift-version 5 "$@" "$metal/NativeCityStockTerrainMetal.swift" "$here/StockTerrainFixture.swift" "$here/ClearSubmergedFixture.swift" "$here/ClearSubmergedMetalChecks.swift" -o "$tmp/metal"
 xcrun --sdk macosx metal -fno-fast-math -c "$prepared/clear-probe.metal" -o "$tmp/clear.air"
 xcrun --sdk macosx metallib "$tmp/clear.air" -o "$tmp/clear.metallib"
 "$tmp/metal" "$terrain/fixtures" "$prepared/textures" "$prepared/stock.json" "$prepared/clear.json" "$tmp/clear.metallib"
fi
