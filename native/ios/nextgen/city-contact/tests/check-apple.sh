#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
xcrun --sdk iphoneos metal -std=metal3.0 -mios-version-min=16.0 -fno-fast-math -c tests/ContactProbe.metal -o "$tmp/ios.air"
xcrun --sdk iphoneos metallib "$tmp/ios.air" -o "$tmp/ios.metallib"
xcrun --sdk macosx metal -std=metal3.0 -mmacosx-version-min=13.0 -fno-fast-math -c tests/ContactProbe.metal -o "$tmp/mac.air"
xcrun --sdk macosx metallib "$tmp/mac.air" -o "$tmp/mac.metallib"
xcrun --sdk macosx swiftc -O CityGroundContact.swift tests/AppleContactProbe.swift -o "$tmp/probe"
"$tmp/probe" "$tmp/mac.metallib"
