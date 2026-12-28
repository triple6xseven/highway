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
swiftc -swift-version 5 -parse-as-library native/ios/platform/diagnostics/NativeFrameDiagnostics.swift native/ios/platform/diagnostics/NativeDeviceReadings.swift native/ios/platform/diagnostics/tests/DiagnosticsChecks.swift -o "$tmp/diagnostics-checks"
"$tmp/diagnostics-checks"
