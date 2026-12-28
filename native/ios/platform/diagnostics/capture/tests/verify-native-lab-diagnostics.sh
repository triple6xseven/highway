#!/bin/sh
# Portable actual collector/capture fixture; optional simulator/device SDK
# typecheck of notification/Metal/resource paths. No app, file or server run.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/../../../../../.." && pwd)
DIAG="$ROOT/native/ios/platform/diagnostics"
CAPTURE="$DIAG/capture"
MODE=${1:-}
BUILD=$(mktemp -d "${TMPDIR:-/tmp}/highway-native-diag-capture.XXXXXX")
trap 'rm -rf "$BUILD"' EXIT HUP INT TERM
set -- "$DIAG/NativeFrameDiagnostics.swift" "$DIAG/NativeDeviceReadings.swift" "$CAPTURE/NativeLabDiagnosticCapture.swift"
swiftc -swift-version 5 -parse-as-library "$@" "$CAPTURE/tests/NativeLabDiagnosticCaptureChecks.swift" -o "$BUILD/checks"
"$BUILD/checks"
if [ "$MODE" = --ios-sdk ]; then
    SIM=$(xcrun --sdk iphonesimulator --show-sdk-path)
    xcrun --sdk iphonesimulator swiftc -swift-version 5 -parse-as-library -typecheck \
        -target "$(uname -m)-apple-ios16.0-simulator" -sdk "$SIM" "$@"
    DEVICE=$(xcrun --sdk iphoneos --show-sdk-path)
    xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck \
        -target arm64-apple-ios16.0 -sdk "$DEVICE" "$@"
    printf '%s\n' 'Native Lab diagnostic capture: simulator and physical-iOS SDK typecheck (not runtime device tests)'
fi
