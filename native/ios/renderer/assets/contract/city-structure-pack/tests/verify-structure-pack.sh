#!/bin/sh
# Exact source oracle + native packed reader/placement; no app activation.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
pack="$here/.."
contract="$pack/.."
source=${1:?Provide clean exact 9c9b605 source checkout with npm ci completed}
shift
contact='';ios=0
while [ "$#" -gt 0 ]; do
    case "$1" in
        --contact-fixture) shift; contact=${1:?contact fixture path}; shift;;
        --ios-sdk) ios=1;shift;;
        *) echo "Unknown argument: $1" >&2;exit 1;;
    esac
done
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT HUP INT TERM
node "$pack/export-structure.mjs" --check "$source"
if [ -n "$contact" ]; then
    node "$here/structure-source-oracle.mjs" "$source" "$tmp/oracle.json" "$contact"
else
    node "$here/structure-source-oracle.mjs" "$source" "$tmp/oracle.json"
fi
mkdir -p "$tmp/package/city/structures"
cp "$pack/HeliosWestPool.native.bin" "$tmp/package/city/structures/helios-west-pool.native.bin"
"${SWIFTC:-swiftc}" -module-cache-path "$tmp/module-cache" -O -swift-version 5 -parse-as-library -D HIGHWAY_ASSET_CONTRACT_HOST_ONLY -D HIGHWAY_HELIOS_POOL_HOST_ONLY \
    "$contract/NativeAssetCatalog.swift" "$pack/NativeHeliosPoolPlacement.swift" "$pack/NativeHeliosPoolPack.swift" "$here/HeliosPoolPackChecks.swift" -o "$tmp/checks"
"$tmp/checks" "$tmp/oracle.json" "$pack/structure-catalog.v1.json" "$pack/structure-placement.v1.json" "$tmp/package"
if [ "$ios" -eq 1 ]; then
    sdk=$(xcrun --sdk iphoneos --show-sdk-path)
    xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios16.0 -sdk "$sdk" \
       "$contract/NativeAssetCatalog.swift" "$pack/NativeHeliosPoolPlacement.swift" "$pack/NativeHeliosPoolPack.swift"
    echo 'Native Helios pool pack actual Apple SDK typecheck (not runtime or GPU)'
fi
