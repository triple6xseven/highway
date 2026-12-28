#!/bin/sh
# Host-only motion parity; original full-step/suffix JS oracle first.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -f "$tmp/oracle.json" "$tmp/motion-checks"; rmdir "$tmp"' EXIT
node "$here/generate-oracle.mjs" --check "$tmp/oracle.json"
swiftc -swift-version 5 -parse-as-library \
    "$here/../../math/PassReferenceTrig.swift" "$here/../PassMotion.swift" "$here/../PassMotionData.generated.swift" \
    "$here/MotionChecks.swift" -o "$tmp/motion-checks"
"$tmp/motion-checks" "$tmp/oracle.json"
