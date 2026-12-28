#!/bin/sh
# Host-only adapter composition/lifecycle checks, no app activation.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
core="$here/../.."
input="$core/../../platform/input"
tmp=$(mktemp -d)
trap 'rm -f "$tmp/frame-checks"; rmdir "$tmp"' EXIT
node "$here/probe-frame-recipes.mjs"
swiftc -O -swift-version 5 -parse-as-library \
    "$core/math/PassReferenceTrig.swift" "$core/TickClock.swift" "$core/PassDrivetrain.swift" "$core/StockPassData.generated.swift" \
    "$core/assists/PassAssists.swift" "$core/assists/PassAssistData.generated.swift" \
    "$core/tires/PassTires.swift" "$core/tires/StockPassTireData.generated.swift" \
    "$core/suspension/PassSuspension.swift" "$core/suspension/PassSuspensionData.generated.swift" \
    "$core/integration/PassMotion.swift" "$core/integration/PassMotionData.generated.swift" \
    "$core/route/CanyonPassRoute.swift" "$core/route/CanyonRouteData.generated.swift" \
    "$core/rail/CanyonRailContact.swift" "$core/rail/StockRailData.generated.swift" \
    "$core/session/GroundedPassSession.swift" "$core/session/PassSessionData.generated.swift" \
    "$core/ride/GroundedCanyonRide.swift" "$input/LandscapeArrowInput.swift" "$input/LandscapeArrowData.generated.swift" \
    "$here/../GroundedRideFrameAdapter.swift" "$here/FrameChecks.swift" -o "$tmp/frame-checks"
"$tmp/frame-checks"
