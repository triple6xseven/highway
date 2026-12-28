#!/bin/sh
set -eu
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/../../../../../.." && pwd)
INPUT="$ROOT/native/ios/platform/input"
SURFACE="$INPUT/surface"
BUILD=$(mktemp -d "${TMPDIR:-/tmp}/highway-arrow-surface.XXXXXX")
trap 'rm -rf "$BUILD"' EXIT HUP INT TERM
(cd "$ROOT" && node "$SURFACE/tests/generate-dock-oracle.mjs") > "$BUILD/dock.json"
swiftc -swift-version 5 -parse-as-library \
    "$INPUT/LandscapeArrowInput.swift" "$INPUT/LandscapeArrowData.generated.swift" \
    "$SURFACE/ArrowTouchDispatch.swift" "$SURFACE/ArrowSurfaceLayout.swift" \
    "$SURFACE/tests/ArrowSurfaceChecks.swift" -o "$BUILD/checks"
"$BUILD/checks" "$BUILD/dock.json"
if [ "${1:-}" = --ios-sdk ]; then
    SDK=$(xcrun --sdk iphonesimulator --show-sdk-path)
    xcrun --sdk iphonesimulator swiftc -swift-version 5 -parse-as-library -typecheck \
        -target "$(uname -m)-apple-ios16.0-simulator" -sdk "$SDK" \
        "$INPUT/LandscapeArrowInput.swift" "$INPUT/LandscapeArrowData.generated.swift" \
        "$SURFACE/ArrowTouchDispatch.swift" "$SURFACE/ArrowSurfaceLayout.swift" \
        "$SURFACE/NativeArrowTouchSurface.swift" "$SURFACE/tests/UIKitArrowSurfaceChecks.swift"
    printf '%s\n' 'UIKit surface and test-only probe: iOS simulator SDK typecheck (not runtime touch execution)'
fi
