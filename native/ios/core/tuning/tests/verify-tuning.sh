#!/bin/sh
# Host-only parity gate. The original, pinned JS source generates the oracle.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -f "$tmp/oracle.json" "$tmp/tuning-checks"; rmdir "$tmp"' EXIT
node "$here/generate-oracle.mjs" --check "$tmp/oracle.json"
swiftc -swift-version 5 -parse-as-library \
    "$here/../TuningSelection.swift" "$here/../TuningSetup.swift" \
    "$here/../TuningStockData.generated.swift" "$here/TuningChecks.swift" \
    -o "$tmp/tuning-checks"
"$tmp/tuning-checks" "$tmp/oracle.json"
