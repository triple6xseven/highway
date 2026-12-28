#!/bin/sh
# Host-only parity gate. Requires Node 24, Git, tar and swiftc (macOS CI).
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -f "$tmp/oracle.json" "$tmp/route-checks"; rmdir "$tmp"' EXIT
node "$here/generate-route-oracle.mjs" --check "$tmp/oracle.json"
swiftc -swift-version 5 -parse-as-library \
    "$here/../../math/PassReferenceTrig.swift" "$here/../../TickClock.swift" "$here/../../PassDrivetrain.swift" \
    "$here/../../StockPassData.generated.swift" \
    "$here/../CanyonPassRoute.swift" "$here/../CanyonRouteData.generated.swift" \
    "$here/RouteChecks.swift" -o "$tmp/route-checks"
"$tmp/route-checks" "$tmp/oracle.json"
