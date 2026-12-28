#!/bin/sh
# Host-only restricted ZXC Sport lab gate; NOT the all-mode gate.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
core="$here/../.."
tmp=$(mktemp -d)
trap 'rm -f "$tmp/oracle.json" "$tmp/zxc-sport-lab-checks"; rmdir "$tmp"' EXIT
node "$here/generate-ride-oracle.mjs" --check "$tmp/oracle.json"
swiftc -O -swift-version 5 -parse-as-library \
    "$core/TickClock.swift" "$core/PassDrivetrain.swift" "$core/StockPassData.generated.swift" \
    "$core/assists/PassAssists.swift" "$core/assists/PassAssistData.generated.swift" \
    "$core/tires/PassTires.swift" "$core/tires/StockPassTireData.generated.swift" \
    "$core/suspension/PassSuspension.swift" "$core/suspension/PassSuspensionData.generated.swift" \
    "$core/integration/PassMotion.swift" "$core/integration/PassMotionData.generated.swift" \
    "$core/route/CanyonPassRoute.swift" "$core/route/CanyonRouteData.generated.swift" \
    "$core/rail/CanyonRailContact.swift" "$core/rail/StockRailData.generated.swift" \
    "$core/session/GroundedPassSession.swift" "$core/session/PassSessionData.generated.swift" \
    "$here/../GroundedCanyonRide.swift" "$here/../GroundedZxcSportLab.swift" "$here/ZxcSportLabChecks.swift" -o "$tmp/zxc-sport-lab-checks"
"$tmp/zxc-sport-lab-checks" "$tmp/oracle.json"
