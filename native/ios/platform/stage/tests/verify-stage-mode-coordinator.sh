#!/bin/sh
# Pure Swift stage reducer + the ACTUAL original PlaybackGate. No app, UI,
# rendering resource or physics startup. Set TMPDIR to overlay if needed.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/../../../../.." && pwd)
PLATFORM="$ROOT/native/ios/platform"
BUILD=$(mktemp -d "${TMPDIR:-/tmp}/highway-stage-mode.XXXXXX")
trap 'rm -rf "$BUILD"' EXIT HUP INT TERM
swiftc -swift-version 5 -parse-as-library \
    "$PLATFORM/PlaybackGate.swift" "$PLATFORM/stage/NativeStageModeCoordinator.swift" \
    "$PLATFORM/stage/tests/NativeStageCoordinatorChecks.swift" -o "$BUILD/checks"
"$BUILD/checks"
