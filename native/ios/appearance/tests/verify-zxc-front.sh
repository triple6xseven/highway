#!/bin/sh
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
root=$(CDPATH= cd -- "$here/../../../.." && pwd)
pin=173cf8cc876df05af116f2e11d14b7c6a3e4f092
tmp=$(mktemp -d "${TMPDIR:-/tmp}/highway-zxc-front.XXXXXX")
trap 'rm -rf "$tmp"' EXIT HUP INT TERM
catalog=native/ios/renderer/assets/contract
git -C "$root" show "$pin:$catalog/NativeAssetCatalog.swift" > "$tmp/NativeAssetCatalog.swift"
git -C "$root" show "$pin:$catalog/catalog.v1.json" > "$tmp/catalog.json"
(cd "$tmp" && printf '%s\n' 'a78deb30aad1b5556286c5c6cbab959e9fef4a91c76c2d0b99f533df09289b84  NativeAssetCatalog.swift' '57573d6dd78988b0f2c3d5f4168e9100bb3700b9c710867dd0e968e24e69c696  catalog.json' | shasum -a 256 -c)
node "$here/export-zxc-front.mjs" "$tmp/pack" "$tmp/catalog.json"
swiftc -O -swift-version 5 -parse-as-library "$tmp/NativeAssetCatalog.swift" "$here/../BodyKitSelection.swift" "$here/../BodyLookBook.swift" "$here/../ZxcBodyAssetBinding.swift" "$here/../ZxcFrontAssetBinding.swift" "$here/ZxcFrontAssetChecks.swift" -o "$tmp/asset-checks"
"$tmp/asset-checks" "$tmp/pack"
swiftc -O -swift-version 5 -parse-as-library "$tmp/NativeAssetCatalog.swift" "$here/../BodyKitSelection.swift" "$here/../BodyLookBook.swift" "$here/../ZxcBodyAssetBinding.swift" "$here/ZxcBodyAssetChecks.swift" -o "$tmp/body-asset-checks"
"$tmp/body-asset-checks" "$tmp/pack"
# Save only tested authoring inputs and receipt. Stock catalog files already
# exist elsewhere; no duplicate game binaries or unqualified runtime bundle.
if [ "$#" -eq 1 ]; then
  mkdir -p "$1"
  cp "$tmp/pack/receipt.json" "$1/"
  for revision in a b; do
    mkdir -p "$1/$revision/vehicles/zxc-mobile"
    cp "$tmp/pack/$revision/catalog.json" "$1/$revision/"
    for slot in front skirts arches rear wing; do
      cp -R "$tmp/pack/$revision/vehicles/zxc-mobile/$slot" "$1/$revision/vehicles/zxc-mobile/"
    done
  done
fi
