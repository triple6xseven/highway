#!/bin/sh
# Host-only native controls parity, independent of drivetrain and the app.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -f "$tmp/oracle.json" "$tmp/assists-checks"; rmdir "$tmp"' EXIT
node "$here/generate-oracle.mjs" --check "$tmp/oracle.json"
swiftc -swift-version 5 -parse-as-library \
    "$here/../PassAssists.swift" "$here/../PassAssistData.generated.swift" \
    "$here/AssistsChecks.swift" -o "$tmp/assists-checks"
"$tmp/assists-checks" "$tmp/oracle.json"
