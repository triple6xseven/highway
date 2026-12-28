#!/bin/sh
# Pinned JS vs native pure-roll crest, body and rail contact controls.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
core="$here/../.."
tmp=$(mktemp -d)
trap 'rm -f "$tmp/oracle.json" "$tmp/ride-checks"; rmdir "$tmp"' EXIT
if [ "$#" = 0 ]; then
    node "$here/generate-tilted-oracle.mjs" "$tmp/oracle.json"
    oracle="$tmp/oracle.json"
elif [ "$#" = 2 ] && [ "$1" = --canonical-linux ] &&
     [ "${HIGHWAY_TILTED_PINNED_REFERENCE:-}" = 1 ] && [ "${HIGHWAY_TILTED_FULL_STRICT:-}" = 1 ]; then
    python3 "$core/math/tests/reference_bundle.py" verify "$2"
    oracle="$2/tilted-oracle.json"
else
    echo 'Canonical Linux oracle requires exact pinned reference and full strict gate' >&2; exit 1
fi
input="$core/../../platform/input"
swiftc -O -swift-version 5 -parse-as-library \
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
    "$input/binding/ZxcSportTouchBinding.swift" "$here/TiltedChecks.swift" -o "$tmp/ride-checks"
"$tmp/ride-checks" "$oracle"
