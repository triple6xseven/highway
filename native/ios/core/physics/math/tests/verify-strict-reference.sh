#!/bin/sh
# Explicit Linux x64 JS reference, not a Safari or host-selected math profile.
# On Apple's host the existing full tilted gate can be run with the two
# explicit HIGHWAY_TILTED_* flags; do not infer Apple parity from this gate.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -f "$tmp/oracle.txt" "$tmp/reference-checks"; rmdir "$tmp"' EXIT
node "$here/generate-reference-trig-oracle.mjs" "$tmp/oracle.txt"
swiftc -O -swift-version 5 -parse-as-library \
    "$here/../PassReferenceTrig.swift" "$here/ReferenceTrigChecks.swift" -o "$tmp/reference-checks"
"$tmp/reference-checks" "$tmp/oracle.txt"
HIGHWAY_TILTED_PINNED_REFERENCE=1 HIGHWAY_TILTED_FULL_STRICT=1 \
    bash "$here/../../tilted/tests/verify-tilted.sh"
