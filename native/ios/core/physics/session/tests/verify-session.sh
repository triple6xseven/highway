#!/bin/sh
# Host-only cumulative assembly and independent native route parity.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
core="$here/../.."
tmp=$(mktemp -d)
trap 'rm -f "$tmp/oracle.json" "$tmp/session-checks"; rmdir "$tmp"' EXIT
node "$here/generate-oracle.mjs" --check "$tmp/oracle.json"
swiftc -O -swift-version 5 -parse-as-library \
    "$core/math/PassReferenceTrig.swift" "$core/TickClock.swift" "$core/PassDrivetrain.swift" "$core/StockPassData.generated.swift" \
    "$core/assists/PassAssists.swift" "$core/assists/PassAssistData.generated.swift" \
    "$core/tires/PassTires.swift" "$core/tires/StockPassTireData.generated.swift" \
    "$core/suspension/PassSuspension.swift" "$core/suspension/PassSuspensionData.generated.swift" \
    "$core/integration/PassMotion.swift" "$core/integration/PassMotionData.generated.swift" \
    "$core/route/CanyonPassRoute.swift" "$core/route/CanyonRouteData.generated.swift" \
    "$core/rail/CanyonRailContact.swift" "$core/rail/StockRailData.generated.swift" \
    "$here/../GroundedPassSession.swift" "$here/../PassSessionData.generated.swift" \
    "$here/SessionChecks.swift" -o "$tmp/session-checks"
"$tmp/session-checks" "$tmp/oracle.json"
