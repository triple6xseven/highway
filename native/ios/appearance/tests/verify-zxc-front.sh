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
node "$here/pack-zxc-body.mjs" "$tmp/pack" "$tmp/native-pack"
resource="$root/native/ios/renderer/materials/ZxcMaterialResource.swift"
shader="$root/native/ios/renderer/materials/ZxcMaterialShaders.metal"
printf '%s  %s\n' ff7c4e89bf699f3f4f878b7ee304154752cce6e6bcb170a8fdc949783796796d "$resource" 067de9093b9f774a296d8b3549dd804fe7b3bfc6dcb8e19a1a3c143b85aeb659 "$shader" | shasum -a 256 -c
swiftc -O -swift-version 5 -parse-as-library "$tmp/NativeAssetCatalog.swift" "$resource" "$here/../BodyKitSelection.swift" "$here/../BodyLookBook.swift" "$here/../ZxcBodyAssetBinding.swift" "$here/../ZxcAccessoryNativePack.swift" "$here/ZxcNativePackChecks.swift" -o "$tmp/native-pack-checks"
"$tmp/native-pack-checks" "$tmp/native-pack"
# Real GPU and iOS SDK qualification, deliberately separate from host ABI.
if [ "${ZXC_ACCESSORY_METAL:-0}" = 1 ]; then
  renderer="$root/native/ios/renderer"
  xcrun --sdk macosx metal -c "$shader" -o "$tmp/accessory.air"
  xcrun --sdk macosx metallib "$tmp/accessory.air" -o "$tmp/accessory.metallib"
  swiftc -O -swift-version 5 -parse-as-library "$tmp/NativeAssetCatalog.swift" "$resource" "$renderer/materials/ZxcMaterialMetal.swift" "$renderer/NativeRendererMath.swift" \
      "$here/../BodyKitSelection.swift" "$here/../BodyLookBook.swift" "$here/../ZxcBodyAssetBinding.swift" \
      "$here/../ZxcAccessoryNativePack.swift" "$here/../ZxcAccessoryMetal.swift" "$here/../ZxcAccessoryKitStore.swift" \
      "$here/../ZxcBodyPresentation.swift" "$here/ZxcAccessoryMetalChecks.swift" "$here/ZxcKitCompositionChecks.swift" -o "$tmp/accessory-metal"
  "$tmp/accessory-metal" "$tmp/native-pack" "$tmp/accessory.metallib" "$renderer/assets/ZxcMobile.json" "$renderer/assets/materials/ZxcMobile.materials.json"
  sdk=$(xcrun --sdk iphoneos --show-sdk-path)
  xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios16.0 -sdk "$sdk" \
      "$tmp/NativeAssetCatalog.swift" "$resource" "$renderer/materials/ZxcMaterialMetal.swift" "$renderer/NativeRendererMath.swift" \
      "$here/../BodyKitSelection.swift" "$here/../BodyLookBook.swift" "$here/../ZxcBodyAssetBinding.swift" \
      "$here/../ZxcAccessoryNativePack.swift" "$here/../ZxcAccessoryMetal.swift" "$here/../ZxcAccessoryKitStore.swift" "$here/../ZxcBodyPresentation.swift"
  xcrun --sdk iphoneos metal -c "$shader" -o "$tmp/ios-accessory.air"
  echo 'NATIVE_ZXC_ACCESSORY_IOS_SDK_PASS (not an app run)'
fi

# Save only tested authoring inputs and receipt. Stock catalog files already
# exist elsewhere; no duplicate game binaries or unqualified runtime bundle.
if [ "$#" -eq 1 ]; then
  mkdir -p "$1"
  cp "$tmp/pack/receipt.json" "$1/"
  cp "$tmp/native-pack/native-receipt.json" "$1/"
  for revision in a b; do
    mkdir -p "$1/$revision/vehicles/zxc-mobile"
    cp "$tmp/pack/$revision/catalog.json" "$1/$revision/"
    mkdir -p "$1/native/$revision/vehicles/zxc-mobile"
    cp "$tmp/native-pack/$revision/catalog.json" "$1/native/$revision/"
    for slot in front skirts arches rear wing; do
      cp -R "$tmp/pack/$revision/vehicles/zxc-mobile/$slot" "$1/$revision/vehicles/zxc-mobile/"
      cp -R "$tmp/native-pack/$revision/vehicles/zxc-mobile/$slot" "$1/native/$revision/vehicles/zxc-mobile/"
    done
  done
fi
