#!/usr/bin/env bash
# Portable reference generator checks and real Swift host contract checks.
# Run on macOS with Node 24, npm ci and Xcode command line tools.
set -euo pipefail
root="$(cd "$(dirname "$0")/../../.." && pwd)"
cd "$root"
node native/ios/core/Fixtures/export-slice.mjs --check
node --test native/ios/core/Fixtures/export-slice.test.mjs
node native/ios/renderer/assets/export-kaido.mjs --check
node --test native/ios/renderer/assets/kaido.test.mjs
node native/ios/renderer/assets/export-zxc-mobile.mjs --check
node --test native/ios/renderer/assets/zxc-mobile.test.mjs
node native/ios/renderer/assets/materials/export-zxc-materials.mjs --check
node --test native/ios/renderer/assets/materials/zxc-materials.test.mjs
node native/ios/renderer/scenery/export-canyon.mjs --check
node --test native/ios/renderer/scenery/canyon-scenery.test.mjs
sh native/ios/core/tests/verify-core.sh native/ios/core/Fixtures/Slice.json native/ios/core/Fixtures/ZxcSlice.json
sh native/ios/core/physics/tests/verify-physics.sh
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
swiftc -swift-version 5 -parse-as-library native/ios/network/RelayProtocol.swift native/ios/network/tests/RelayContractTest.swift -o "$tmp/relay-contract"
"$tmp/relay-contract"
swiftc -swift-version 5 -parse-as-library native/ios/platform/PlaybackGate.swift native/ios/platform/tests/PlaybackGateTests.swift -o "$tmp/platform-gate"
"$tmp/platform-gate"
swiftc -swift-version 5 -parse-as-library native/ios/core/SliceAsset.swift native/ios/renderer/NativeRendererMath.swift native/ios/renderer/MetalGeometry.swift native/ios/renderer/tests/RendererChecks.swift -o "$tmp/renderer-checks"
"$tmp/renderer-checks" native/ios/core/Fixtures/Slice.json native/ios/renderer/assets/Kaido.json native/ios/core/Fixtures/ZxcSlice.json native/ios/renderer/assets/ZxcMobile.json
swiftc -O -swift-version 5 -parse-as-library native/ios/core/SliceAsset.swift native/ios/renderer/NativeRendererMath.swift native/ios/renderer/MetalGeometry.swift native/ios/renderer/scenery/CanyonSceneryData.swift native/ios/renderer/scenery/CanyonScenery.swift native/ios/renderer/scenery/tests/SceneryChecks.swift -o "$tmp/scenery-checks"
"$tmp/scenery-checks" native/ios/renderer/scenery native/ios/core/Fixtures/Slice.json native/ios/core/Fixtures/ZxcSlice.json
xcrun -sdk macosx metal -c native/ios/renderer/materials/ZxcMaterialShaders.metal -o "$tmp/zxc-material.air"
xcrun -sdk macosx metallib "$tmp/zxc-material.air" -o "$tmp/zxc-material.metallib"
swiftc -swift-version 5 -parse-as-library native/ios/renderer/materials/ZxcMaterialResource.swift native/ios/renderer/materials/ZxcMaterialMetal.swift native/ios/renderer/materials/tests/ZxcMaterialChecks.swift -o "$tmp/zxc-material-checks"
"$tmp/zxc-material-checks" native/ios/renderer/assets/ZxcMobile.json native/ios/renderer/assets/materials/ZxcMobile.materials.json native/ios/renderer/assets/Kaido.json "$tmp/zxc-material.metallib"
