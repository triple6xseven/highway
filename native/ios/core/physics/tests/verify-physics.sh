#!/bin/sh
# Host native parity gate. Requires Node and swiftc (macOS CI).
# The exact original JS source acts as the oracle; no 6 MB golden JSON is
# checked in or bundled in the app.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -f "$tmp/oracle.json" "$tmp/physics-checks"; rmdir "$tmp"' EXIT
node "$here/generate-oracle.mjs" --check "$tmp/oracle.json"
swiftc -swift-version 5 -parse-as-library \
    "$here/../TickClock.swift" "$here/../PassDrivetrain.swift" \
    "$here/../StockPassData.generated.swift" "$here/PhysicsChecks.swift" \
    -o "$tmp/physics-checks"
"$tmp/physics-checks" "$tmp/oracle.json"
