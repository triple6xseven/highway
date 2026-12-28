#!/bin/sh
# Host-only parity gate. Requires Node 24, Git, tar and swiftc (macOS CI).
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -f "$tmp/oracle.json" "$tmp/rail-checks"; rmdir "$tmp"' EXIT
node "$here/generate-rail-oracle.mjs" --check "$tmp/oracle.json"
swiftc -swift-version 5 -parse-as-library \
    "$here/../../TickClock.swift" "$here/../../PassDrivetrain.swift" \
    "$here/../../StockPassData.generated.swift" \
    "$here/../CanyonRailContact.swift" "$here/../StockRailData.generated.swift" \
    "$here/RailChecks.swift" -o "$tmp/rail-checks"
"$tmp/rail-checks" "$tmp/oracle.json"
