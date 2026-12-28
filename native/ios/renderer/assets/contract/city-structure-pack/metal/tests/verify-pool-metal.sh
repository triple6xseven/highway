#!/bin/sh
# Exact source original TileWriter + opaque facade material. Linux host is
# not a Metal renderer. Supply clean exact 9c9b605 source checkout with npm ci.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
metal="$here/..";pack="$metal/..";contract="$pack/.."
source=${1:?Provide clean exact source checkout};mode=${2:---cpu-only};case "$mode" in --cpu-only|--ios-sdk|--metal) ;; *) exit 2;; esac
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT HUP INT TERM;ulimit -c 0 || true
node "$metal/translate-pool.mjs" --check "$source"
node "$pack/tests/structure-source-oracle.mjs" "$source" "$tmp/geometry.json"
node "$here/pool-material-oracle.mjs" "$source" "$tmp/geometry.json" "$tmp/rough.bin" "$tmp/material.json"
mkdir -p "$tmp/package/city/structures";cp "$pack/HeliosWestPool.native.bin" "$tmp/package/city/structures/helios-west-pool.native.bin"
set -- "$contract/NativeAssetCatalog.swift" "$pack/NativeHeliosPoolPlacement.swift" "$pack/NativeHeliosPoolPack.swift" "$metal/HeliosPoolMaterialContract.swift" "$here/PoolMaterialFixture.swift"
run() { bin=$1;shift;"$bin" "$tmp/material.json" "$tmp/rough.bin" "$pack/structure-catalog.v1.json" "$pack/structure-placement.v1.json" "$tmp/package" "$@"; }
"${SWIFTC:-swiftc}" -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library -D HIGHWAY_ASSET_CONTRACT_HOST_ONLY -D HIGHWAY_HELIOS_POOL_HOST_ONLY -D HIGHWAY_HELIOS_POOL_MATERIAL_HOST_ONLY "$@" "$here/PoolMaterialHostChecks.swift" -o "$tmp/host"
run "$tmp/host"
if [ "$mode" = --ios-sdk ]; then
  sdk=$(xcrun --sdk iphoneos --show-sdk-path)
  xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios16.0 -sdk "$sdk" "$@" "$metal/NativeHeliosPoolMetal.swift"
  xcrun --sdk iphoneos metal -fno-fast-math -c "$metal/HeliosPoolMaterial.metal" -o "$tmp/pool-ios.air"
  echo 'HELIOS_POOL_IOS_SDK_PASS actual Apple compilation, not a GPU draw'
elif [ "$mode" = --metal ]; then
  swiftc -O -swift-version 5 -parse-as-library -D HIGHWAY_HELIOS_POOL_METAL_TEST "$@" "$metal/NativeHeliosPoolMetal.swift" "$here/PoolMaterialMetalChecks.swift" -o "$tmp/metal"
  xcrun --sdk macosx metal -fno-fast-math -c "$metal/HeliosPoolMaterial.metal" -o "$tmp/pool.air"
  xcrun --sdk macosx metallib "$tmp/pool.air" -o "$tmp/pool.metallib"
  run "$tmp/metal" "$tmp/pool.metallib"
fi
