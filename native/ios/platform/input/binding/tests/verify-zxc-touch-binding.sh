#!/bin/sh
# Host composition + optional iOS SDK typecheck; never starts the app.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/../../../../../.." && pwd)
core="$ROOT/native/ios/core/physics"
input="$ROOT/native/ios/platform/input"
binding="$input/binding"
surface="$input/surface"
mode=${1:-}
tmp=$(mktemp -d "${TMPDIR:-/tmp}/highway-zxc-touch-binding.XXXXXX")
trap 'rm -rf "$tmp"' EXIT HUP INT TERM
set -- \
    "$core/math/PassReferenceTrig.swift" "$core/TickClock.swift" "$core/PassDrivetrain.swift" "$core/StockPassData.generated.swift" \
    "$core/assists/PassAssists.swift" "$core/assists/PassAssistData.generated.swift" \
    "$core/tires/PassTires.swift" "$core/tires/StockPassTireData.generated.swift" \
    "$core/suspension/PassSuspension.swift" "$core/suspension/PassSuspensionData.generated.swift" \
    "$core/integration/PassMotion.swift" "$core/integration/PassMotionData.generated.swift" \
    "$core/route/CanyonPassRoute.swift" "$core/route/CanyonRouteData.generated.swift" \
    "$core/rail/CanyonRailContact.swift" "$core/rail/StockRailData.generated.swift" \
    "$core/session/GroundedPassSession.swift" "$core/session/PassSessionData.generated.swift" \
    "$core/ride/GroundedCanyonRide.swift" "$core/ride/GroundedZxcSportLab.swift" \
    "$core/frame/GroundedRideFrameAdapter.swift" \
    "$input/LandscapeArrowInput.swift" "$input/LandscapeArrowData.generated.swift" \
    "$surface/ArrowTouchDispatch.swift" "$surface/ArrowSurfaceLayout.swift" \
    "$binding/ZxcSportTouchBinding.swift"
swiftc -O -swift-version 5 -parse-as-library "$@" "$binding/tests/ZxcSportTouchBindingChecks.swift" -o "$tmp/checks"
"$tmp/checks"
if [ "$mode" = --ios-sdk ]; then
    sdk=$(xcrun --sdk iphonesimulator --show-sdk-path)
    xcrun --sdk iphonesimulator swiftc -swift-version 5 -parse-as-library -typecheck \
        -target "$(uname -m)-apple-ios16.0-simulator" -sdk "$sdk" "$@" "$surface/NativeArrowTouchSurface.swift"
    printf '%s\n' 'Restricted ZXC Sport UIKit binding: simulator SDK typecheck (not runtime touch execution)'
fi
