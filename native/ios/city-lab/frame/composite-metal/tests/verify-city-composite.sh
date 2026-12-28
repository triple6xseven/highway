#!/bin/sh
# Portable original source + immutable composite admission proof, and an
# actual Apple Metal gate with the separately owned existing shaders/adapters.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
composite="$here/..";frame="$composite/..";city="$frame/..";world="$city/world";replay="$city/visual-replay";terrain="$frame/terrain";stock="$terrain/metal"
contract="$city/../renderer/assets/contract";pack="$contract/palm-pack";palm="$pack/metal"
mode=${1:---cpu-only};case "$mode" in --cpu-only|--ios-sdk|--metal) ;; *) exit 2;; esac
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT HUP INT TERM;ulimit -c 0 || true
node "$replay/tests/replay-source-oracle.mjs" "$tmp/replay.json"
node "$frame/tests/palm-source-witness.mjs" --check
node "$terrain/tests/source-terrain.mjs" --check "$tmp/terrain.json"
node "$stock/translate-stock.mjs" --check
node "$stock/tests/stock-source-oracle.mjs" "$tmp/textures" "$tmp/stock.json"
mkdir -p "$tmp/package/city/foliage";cp "$pack/Palm.native.bin" "$tmp/package/city/foliage/palm.native.bin"
set -- "$world/CityTileArchive.swift" "$contract/NativeAssetCatalog.swift" "$frame/CityFrameBinding.swift" "$terrain/CityTerrainPack.swift" "$pack/NativePalmPack.swift" "$pack/NativePalmInstance.swift" "$palm/NativePalmDrawContract.swift" "$replay/CityVisualReplay.swift" "$stock/CityStockTerrainContract.swift" "$stock/tests/StockTerrainFixture.swift" "$composite/CityCompositeAdmission.swift" "$here/CompositeFixture.swift"
run() { bin=$1;shift;"$bin" "$world/fixtures/HeliosOrbitalTiles.json" "$frame/fixtures/PalmPlacements.json" "$pack/palm-catalog.v1.json" "$tmp/package" "$terrain/fixtures" "$tmp/textures" "$tmp/replay.json" "$tmp/stock.json" "$@"; }
swiftc -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library -D HIGHWAY_ASSET_CONTRACT_HOST_ONLY -D HIGHWAY_PALM_PACK_HOST_ONLY -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY "$@" "$here/CompositeHostChecks.swift" -o "$tmp/host"
run "$tmp/host"
if [ "$mode" = --ios-sdk ]; then
  sdk=$(xcrun --sdk iphoneos --show-sdk-path)
  xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios16.0 -sdk "$sdk" "$@" "$stock/NativeCityStockTerrainMetal.swift" "$palm/NativePalmMetal.swift" "$composite/NativeCityCompositeMetal.swift"
  xcrun --sdk iphoneos metal -fno-fast-math -c "$stock/CityStockTerrain.metal" -o "$tmp/terrain-ios.air"
  xcrun --sdk iphoneos metal -fno-fast-math -c "$palm/PalmMaterial.metal" -o "$tmp/palm-ios.air"
  echo 'CITY_COMPOSITE_IOS_SDK_PASS actual Apple compilation, not a GPU draw'
elif [ "$mode" = --metal ]; then
  swiftc -O -swift-version 5 -parse-as-library "$@" "$stock/NativeCityStockTerrainMetal.swift" "$palm/NativePalmMetal.swift" "$composite/NativeCityCompositeMetal.swift" "$here/CompositeMetalChecks.swift" -o "$tmp/metal"
  xcrun --sdk macosx metal -fno-fast-math -c "$stock/CityStockTerrain.metal" -o "$tmp/terrain.air"
  xcrun --sdk macosx metallib "$tmp/terrain.air" -o "$tmp/terrain.metallib"
  xcrun --sdk macosx metal -fno-fast-math -c "$palm/PalmMaterial.metal" -o "$tmp/palm.air"
  xcrun --sdk macosx metallib "$tmp/palm.air" -o "$tmp/palm.metallib"
  run "$tmp/metal" "$tmp/terrain.metallib" "$tmp/palm.metallib"
fi
