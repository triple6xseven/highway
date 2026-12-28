#!/bin/sh
# Dedicated macOS host gate. Requires scene source + grounded frame source
# in the same candidate; neither activates an app or touches a GPU.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
renderer="$here/../.."
core="$renderer/../core/physics"
input="$renderer/../platform/input"
tmp=$(mktemp -d)
trap 'rm -f "$tmp/scene-checks"; rmdir "$tmp"' EXIT
node "$here/probe-live-scene.mjs"
swiftc -O -swift-version 5 -parse-as-library \
 "$core/../SliceAsset.swift" "$renderer/NativeRendererMath.swift" "$renderer/scenery/CanyonSceneryData.swift" \
 "$core/math/PassReferenceTrig.swift" "$core/TickClock.swift" "$core/PassDrivetrain.swift" "$core/StockPassData.generated.swift" \
 "$core/assists/PassAssists.swift" "$core/assists/PassAssistData.generated.swift" \
 "$core/tires/PassTires.swift" "$core/tires/StockPassTireData.generated.swift" \
 "$core/suspension/PassSuspension.swift" "$core/suspension/PassSuspensionData.generated.swift" \
 "$core/integration/PassMotion.swift" "$core/integration/PassMotionData.generated.swift" \
 "$core/route/CanyonPassRoute.swift" "$core/route/CanyonRouteData.generated.swift" \
 "$core/rail/CanyonRailContact.swift" "$core/rail/StockRailData.generated.swift" \
 "$core/session/GroundedPassSession.swift" "$core/session/PassSessionData.generated.swift" \
 "$core/ride/GroundedCanyonRide.swift" "$input/LandscapeArrowInput.swift" "$input/LandscapeArrowData.generated.swift" \
 "$core/frame/GroundedRideFrameAdapter.swift" "$renderer/live/CanyonLiveCoverage.swift" \
 "$renderer/live/GroundedSceneProjection.swift" "$here/GroundedSceneChecks.swift" -o "$tmp/scene-checks"
"$tmp/scene-checks" "$core/../Fixtures/ZxcSlice.json" "$core/../Fixtures/Slice.json"
