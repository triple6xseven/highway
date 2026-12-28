#!/bin/sh
# Actual original-source Blender Palm -> native packed bytes + host reader.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
pack="$here/.."
contract="$pack/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT HUP INT TERM
node "$pack/export-palm.mjs" --check
node "$here/palm-source-oracle.mjs" "$tmp/oracle.json"
mkdir -p "$tmp/package/city/foliage"
cp "$pack/Palm.native.bin" "$tmp/package/city/foliage/palm.native.bin"
swiftc -O -swift-version 5 -parse-as-library -D HIGHWAY_ASSET_CONTRACT_HOST_ONLY -D HIGHWAY_PALM_PACK_HOST_ONLY \
    "$contract/NativeAssetCatalog.swift" "$pack/NativePalmPack.swift" "$pack/NativePalmInstance.swift" \
    "$here/PalmPackChecks.swift" -o "$tmp/checks"
"$tmp/checks" "$tmp/oracle.json" "$pack/palm-catalog.v1.json" "$tmp/package"
if [ "${1:-}" = --ios-sdk ]; then
    sdk=$(xcrun --sdk iphoneos --show-sdk-path)
    xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios16.0 -sdk "$sdk" \
       "$contract/NativeAssetCatalog.swift" "$pack/NativePalmPack.swift" "$pack/NativePalmInstance.swift"
    echo 'Native Palm pack actual Apple SDK typecheck (not runtime or GPU)'
fi
