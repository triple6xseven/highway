#!/bin/sh
# Host SDK and actual GPU evidence are independent. GPU runner consumes the
# exact host-qualified artifact from this workflow, not another export.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
root=$(CDPATH= cd -- "$here/../../../.." && pwd)
pin=173cf8cc876df05af116f2e11d14b7c6a3e4f092
tmp=$(mktemp -d "${TMPDIR:-/tmp}/highway-zxc-metal.XXXXXX")
trap 'rm -rf "$tmp"' EXIT HUP INT TERM
catalog=native/ios/renderer/assets/contract
git -C "$root" show "$pin:$catalog/NativeAssetCatalog.swift" > "$tmp/NativeAssetCatalog.swift"
git -C "$root" show "$pin:$catalog/catalog.v1.json" > "$tmp/catalog.json"
(cd "$tmp" && printf '%s\n' 'a78deb30aad1b5556286c5c6cbab959e9fef4a91c76c2d0b99f533df09289b84  NativeAssetCatalog.swift' '57573d6dd78988b0f2c3d5f4168e9100bb3700b9c710867dd0e968e24e69c696  catalog.json' | shasum -a 256 -c)
renderer="$root/native/ios/renderer"
resource="$renderer/materials/ZxcMaterialResource.swift"
shader="$renderer/materials/ZxcMaterialShaders.metal"
printf '%s  %s\n' ff7c4e89bf699f3f4f878b7ee304154752cce6e6bcb170a8fdc949783796796d "$resource" 067de9093b9f774a296d8b3549dd804fe7b3bfc6dcb8e19a1a3c143b85aeb659 "$shader" | shasum -a 256 -c
mode=${1:-}
case "$mode" in
  --sdk) [ "$#" -eq 1 ] || exit 2 ;;
  --render) [ "$#" -eq 2 ] || exit 2; artifact=$2 ;;
  *) echo 'Usage: verify-zxc-metal.sh --sdk | --render <qualified-artifact>' >&2; exit 2 ;;
esac
set -- "$tmp/NativeAssetCatalog.swift" "$resource" "$renderer/materials/ZxcMaterialMetal.swift" "$renderer/NativeRendererMath.swift" \
      "$here/../BodyKitSelection.swift" "$here/../BodyLookBook.swift" "$here/../ZxcBodyAssetBinding.swift" \
      "$here/../ZxcAccessoryNativePack.swift" "$here/../ZxcAccessoryMetal.swift" "$here/../ZxcAccessoryKitStore.swift" "$here/../ZxcBodyPresentation.swift" "$here/../finish/NativeVehicleFinish.swift" "$here/../ZxcAppearanceSelectionOwner.swift"
if [ "$mode" = --sdk ]; then
  # Ensure the complete offscreen harness compiles even if the hosted ARM
  # GPU is unavailable. A typecheck never counts as executing that harness.
  swiftc -swift-version 5 -parse-as-library -typecheck "$@" "$here/ZxcAccessoryMetalChecks.swift" "$here/ZxcKitCompositionChecks.swift" "$here/ZxcKitSelectionChecks.swift"
  echo 'NATIVE_ZXC_ACCESSORY_MAC_HARNESS_TYPECHECK_PASS (not GPU execution)'
  sdk=$(xcrun --sdk iphoneos --show-sdk-path)
  xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios16.0 -sdk "$sdk" "$@"
  xcrun --sdk iphoneos metal -c "$shader" -o "$tmp/ios-accessory.air"
  echo 'NATIVE_ZXC_ACCESSORY_IOS_SDK_PASS (not an app run)'
else
  python3 "$here/restore-zxc-qualified-pack.py" "$root" "$tmp/catalog.json" "$artifact" "$tmp/native-pack"
  xcrun --sdk macosx metal -c "$shader" -o "$tmp/accessory.air"
  xcrun --sdk macosx metallib "$tmp/accessory.air" -o "$tmp/accessory.metallib"
  swiftc -O -swift-version 5 -parse-as-library "$@" "$here/ZxcAccessoryMetalChecks.swift" "$here/ZxcKitCompositionChecks.swift" "$here/ZxcKitSelectionChecks.swift" -o "$tmp/accessory-metal"
  "$tmp/accessory-metal" "$tmp/native-pack" "$tmp/accessory.metallib" "$renderer/assets/ZxcMobile.json" "$renderer/assets/materials/ZxcMobile.materials.json"
fi
