#!/bin/sh
# Actual original source assets + portable descriptor admission; no game run.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
root=$(CDPATH= cd -- "$here/../../../../../.." && pwd)
contract="$here/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT HUP INT TERM
node "$contract/export-catalog.mjs" --check
mkdir -p "$tmp/package/vehicles/zxc-mobile" "$tmp/package/imports"
cp "$root/native/ios/renderer/assets/ZxcMobile.json" "$tmp/package/vehicles/zxc-mobile/geometry.json"
cp "$root/native/ios/renderer/assets/materials/ZxcMobile.materials.json" "$tmp/package/vehicles/zxc-mobile/materials.json"
cp "$root/public/islands.glb" "$tmp/package/imports/islands.glb"
swiftc -O -swift-version 5 -parse-as-library -D HIGHWAY_ASSET_CONTRACT_HOST_ONLY \
    "$contract/NativeAssetCatalog.swift" "$here/AssetCatalogChecks.swift" -o "$tmp/checks"
"$tmp/checks" "$contract/catalog.v1.json" "$tmp/package"
if [ "${1:-}" = --ios-sdk ]; then
    sdk=$(xcrun --sdk iphoneos --show-sdk-path)
    xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios16.0 -sdk "$sdk" "$contract/NativeAssetCatalog.swift"
    echo 'Native asset descriptor actual Apple SDK typecheck (not runtime or GPU)'
fi
