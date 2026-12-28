#!/bin/sh
# A native executable, independent of Metal and the simulator. Optionally
# pass the generated game resource to validate it through the real decoder.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -f "$tmp/core-checks"; rmdir "$tmp"' EXIT
swiftc -swift-version 5 -parse-as-library \
    "$here/../SliceAsset.swift" "$here/../Playback.swift" "$here/CoreChecks.swift" \
    -o "$tmp/core-checks"
"$tmp/core-checks" "$@"
