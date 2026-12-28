#!/bin/sh
# Host-only exact actual steered wheel support and real source pose gate.
# No Apple SDK/Metal/GPU/device requirement and no native app activation.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
renderer="$here/../../.."
core="$renderer/../core/physics"
input="$renderer/../platform/input"
tmp=$(mktemp -d)
trap 'rm -f "$tmp/oracle.json" "$tmp/wheel-checks"; rmdir "$tmp"' EXIT
node "$here/generate-wheel-oracle.mjs" "$tmp/oracle.json"
swiftc -O -D HIGHWAY_CONTACT_SUPPORT_HOST_ONLY -swift-version 5 -parse-as-library \
    "$renderer/NativeRendererMath.swift" \
    "$core/math/PassReferenceTrig.swift" "$core/TickClock.swift" "$core/PassDrivetrain.swift" "$core/StockPassData.generated.swift" \
    "$core/assists/PassAssists.swift" "$core/assists/PassAssistData.generated.swift" \
    "$core/tires/PassTires.swift" "$core/tires/StockPassTireData.generated.swift" \
    "$core/suspension/PassSuspension.swift" "$core/suspension/PassSuspensionData.generated.swift" \
    "$core/integration/PassMotion.swift" "$core/integration/PassMotionData.generated.swift" \
    "$core/route/CanyonPassRoute.swift" "$core/route/CanyonRouteData.generated.swift" \
    "$core/rail/CanyonRailContact.swift" "$core/rail/StockRailData.generated.swift" \
    "$core/session/GroundedPassSession.swift" "$core/session/PassSessionData.generated.swift" \
    "$core/ride/GroundedCanyonRide.swift" "$core/ride/GroundedZxcSportLab.swift" "$core/frame/GroundedRideFrameAdapter.swift" \
    "$input/LandscapeArrowInput.swift" "$input/LandscapeArrowData.generated.swift" \
    "$input/surface/ArrowTouchDispatch.swift" "$input/surface/ArrowSurfaceLayout.swift" \
    "$input/binding/ZxcSportTouchBinding.swift" "$renderer/../platform/stage/diagnostics/NativePracticeDiagnostics.swift" "$here/WheelRackChecks.swift" -o "$tmp/wheel-checks"
"$tmp/wheel-checks" "$tmp/oracle.json" "$renderer/assets/ZxcMobile.json" "$renderer/assets/materials/ZxcMobile.materials.json"
