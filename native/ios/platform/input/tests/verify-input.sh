#!/bin/sh
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -f "$tmp/input-checks" "$tmp/oracle.json"; rmdir "$tmp"' EXIT
node "$here/generate-oracle.mjs" --check "$tmp/oracle.json"
swiftc -swift-version 5 -parse-as-library \
    "$here/../LandscapeArrowInput.swift" "$here/../LandscapeArrowData.generated.swift" "$here/InputChecks.swift" \
    -o "$tmp/input-checks"
"$tmp/input-checks" "$tmp/oracle.json"
