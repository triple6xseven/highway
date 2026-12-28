#!/bin/sh
# Actual Apple Metal draw by default. Linux host can exercise original source
# raster/material oracle + bounded input contract, but cannot claim GPU.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
metal="$here/.."
pack="$metal/.."
contract="$pack/.."
mode=${1:-metal}
case "$mode" in metal|--cpu-only|--ios-sdk) ;; *) echo 'Usage: verify-palm-metal.sh [--cpu-only|--ios-sdk]' >&2; exit 2;; esac
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT HUP INT TERM
node "$pack/export-palm.mjs" --check
node "$here/palm-material-oracle.mjs" "$tmp/oracle.json"
set -- "$contract/NativeAssetCatalog.swift" "$pack/NativePalmPack.swift" "$pack/NativePalmInstance.swift" \
       "$metal/NativePalmDrawContract.swift" "$here/PalmMaterialFixture.swift"
swiftc -O -swift-version 5 -parse-as-library "$@" "$here/PalmMaterialHostChecks.swift" -o "$tmp/host"
"$tmp/host" "$tmp/oracle.json"
if [ "$mode" = --cpu-only ]; then
    echo 'Palm source geometry/material oracle + host draw contract only (no Apple Metal execution)'
elif [ "$mode" = --ios-sdk ]; then
    sdk=$(xcrun --sdk iphoneos --show-sdk-path)
    xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios16.0 -sdk "$sdk" \
        "$@" "$metal/NativePalmMetal.swift"
    xcrun --sdk iphoneos metal -c "$metal/PalmMaterial.metal" -o "$tmp/palm-ios.air"
    echo 'NATIVE_PALM_IOS_SDK_TYPECHECK_PASS actual Apple compiler (not runtime or GPU)'
else
    mkdir -p "$tmp/package/city/foliage"
    cp "$pack/Palm.native.bin" "$tmp/package/city/foliage/palm.native.bin"
    swiftc -O -swift-version 5 -parse-as-library -D HIGHWAY_PALM_METAL_TEST \
        "$@" "$metal/NativePalmMetal.swift" "$here/PalmMetalChecks.swift" -o "$tmp/metal-checks"
    xcrun --sdk macosx metal -c "$metal/PalmMaterial.metal" -o "$tmp/palm.air"
    xcrun --sdk macosx metallib "$tmp/palm.air" -o "$tmp/palm.metallib"
    "$tmp/metal-checks" "$tmp/oracle.json" "$pack/palm-catalog.v1.json" "$tmp/package" "$tmp/palm.metallib"
fi
