#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
# The shipped iOS deployment target and the macOS GPU smoke are different.
xcrun -sdk iphoneos metal -std=metal3.0 -mios-version-min=16.0 -fno-fast-math -c tests/LightingProbe.metal -o "$tmp/ios.air"
xcrun -sdk iphoneos metallib "$tmp/ios.air" -o "$tmp/iphone.metallib"
xcrun -sdk macosx metal -std=metal3.0 -mmacosx-version-min=13.0 -fno-fast-math -c tests/LightingProbe.metal -o "$tmp/mac.air"
xcrun -sdk macosx metallib "$tmp/mac.air" -o "$tmp/host.metallib"
xcrun -sdk macosx swiftc -O AfterglowLighting.swift AfterglowShadowGrid.swift tests/AppleLightingProbe.swift -o "$tmp/probe"
"$tmp/probe" "$tmp/host.metallib"
