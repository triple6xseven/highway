#!/bin/sh
# Host native oracle parity, independent of renderer, UI and live solver.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -f "$tmp/suspension-checks" "$tmp/oracle.json"; rmdir "$tmp"' EXIT
node "$here/generate-oracle.mjs" --check "$tmp/oracle.json"
swiftc -swift-version 5 -parse-as-library \
    "$here/../../TickClock.swift" "$here/../../StockPassData.generated.swift" "$here/../../PassDrivetrain.swift" \
    "$here/../PassSuspensionData.generated.swift" "$here/../PassSuspension.swift" "$here/SuspensionChecks.swift" \
    -o "$tmp/suspension-checks"
"$tmp/suspension-checks" "$tmp/oracle.json"
