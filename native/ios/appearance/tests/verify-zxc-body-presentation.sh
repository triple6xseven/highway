#!/bin/sh
# Independent source/Swift check of the visual-only stock wing mask and
# widened wheel transforms. No project activation, no change to physical rack.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
root=$(CDPATH= cd -- "$here/../../../.." && pwd)
renderer="$root/native/ios/renderer"
tmp=$(mktemp -d "${TMPDIR:-/tmp}/highway-zxc-body.XXXXXX")
trap 'rm -rf "$tmp"' EXIT HUP INT TERM
node "$here/zxc-stance-oracle.mjs" "$tmp/stance.json"
swiftc -O -swift-version 5 -parse-as-library \
    "$renderer/NativeRendererMath.swift" "$renderer/materials/ZxcMaterialResource.swift" \
    "$renderer/materials/ZxcMaterialMetal.swift" "$here/../ZxcBodyPresentation.swift" \
    "$here/ZxcBodyPresentationChecks.swift" -o "$tmp/body-presentation"
"$tmp/body-presentation" "$tmp/stance.json" "$renderer/assets/ZxcMobile.json" "$renderer/assets/materials/ZxcMobile.materials.json"
sdk=$(xcrun --sdk iphoneos --show-sdk-path)
xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios16.0 -sdk "$sdk" \
    "$renderer/NativeRendererMath.swift" "$renderer/materials/ZxcMaterialResource.swift" \
    "$renderer/materials/ZxcMaterialMetal.swift" "$here/../ZxcBodyPresentation.swift"
echo 'NATIVE_ZXC_BODY_PRESENTATION_IOS_SDK_PASS (not an app run)'
