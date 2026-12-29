#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$here"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
node generate-catalog.mjs --check
node generate-marks.mjs --check
node tests/browser-oracle.mjs --check
node tests/oracle.mjs "$tmp/oracle.json"
sources=(NativeVinyl.swift NativeVinylStudio.swift VinylCatalog.generated.swift VinylTransfer.swift)
common=(NativeVinylAtlas.swift VinylMarks.generated.swift VinylMetalBinding.swift)
if [[ "${1:---host}" == --apple ]]; then
    test "$(uname -s)" = Darwin
    sdk="$(xcrun --sdk iphoneos --show-sdk-path)"
    xcrun --sdk iphoneos swiftc -target arm64-apple-ios16.0 -sdk "$sdk" -typecheck "${sources[@]}" "${common[@]}" NativeVinylBoardController.swift
    xcrun --sdk iphoneos metal -c tests/ProjectionChecks.metal -o "$tmp/ios.air"
    xcrun --sdk iphoneos metallib "$tmp/ios.air" -o "$tmp/ios.metallib"
    echo VINYL_UIKIT_AND_METAL_IPHONEOS_PASS
    xcrun --sdk macosx swiftc "${sources[@]}" tests/Checks.swift -o "$tmp/check"
    "$tmp/check" "$tmp/oracle.json" "$tmp/store"
    xcrun --sdk macosx metal -c tests/ProjectionChecks.metal -o "$tmp/check.air"
    xcrun --sdk macosx metallib "$tmp/check.air" -o "$tmp/check.metallib"
    xcrun --sdk macosx swiftc "${sources[@]}" "${common[@]}" tests/AppleChecks.swift -o "$tmp/apple"
    "$tmp/apple" tests/OriginalCanvasAndGL.json "$tmp/check.metallib"
else
    test "${1:---host}" = --host
    sw="${SWIFTC:-swiftc}"; flags=()
    if [[ "$(uname -s)" == Linux ]];then flags+=(-use-ld=lld);fi
    "$sw" -module-cache-path "${SWIFT_MODULE_CACHE:-$tmp/cache}" "${flags[@]}" "${sources[@]}" tests/Checks.swift -o "$tmp/check"
    "$tmp/check" "$tmp/oracle.json" "$tmp/store"
fi
