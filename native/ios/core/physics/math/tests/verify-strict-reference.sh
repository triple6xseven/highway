#!/bin/sh
# Explicit Linux x64 JS reference, not a Safari or host-selected math profile.
# --canonical-linux <bundle> consumes an independently generated, exact
# Linux x64 Node24 oracle on any Swift host. No host-generated replacement.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -f "$tmp/oracle.txt" "$tmp/reference-checks"; rmdir "$tmp"' EXIT
if [ "$#" = 0 ]; then
    node "$here/generate-reference-trig-oracle.mjs" "$tmp/oracle.txt"
    words="$tmp/oracle.txt"
elif [ "$#" = 2 ] && [ "$1" = --canonical-linux ]; then
    python3 "$here/reference_bundle.py" verify "$2"
    words="$2/trig-words.txt"
else
    echo 'Usage: verify-strict-reference.sh [--canonical-linux BUNDLE]' >&2; exit 1
fi
swiftc -O -swift-version 5 -parse-as-library \
    "$here/../PassReferenceTrig.swift" "$here/ReferenceTrigChecks.swift" -o "$tmp/reference-checks"
"$tmp/reference-checks" "$words"
HIGHWAY_TILTED_PINNED_REFERENCE=1 HIGHWAY_TILTED_FULL_STRICT=1 \
    bash "$here/../../tilted/tests/verify-tilted.sh" "$@"
