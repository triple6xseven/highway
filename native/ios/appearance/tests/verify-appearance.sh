#!/bin/sh
# Portable original JS oracle + actual native host compilation; no app activation.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
tmp=$(mktemp -d "${TMPDIR:-/tmp}/highway-appearance.XXXXXX")
trap 'rm -rf "$tmp"' EXIT HUP INT TERM
node "$here/generate-oracle.mjs" "$tmp/oracle.json"
swiftc -O -swift-version 5 -parse-as-library "$here/../BodyKitSelection.swift" "$here/AppearanceChecks.swift" -o "$tmp/appearance-checks"
"$tmp/appearance-checks" "$tmp/oracle.json"
node "$here/generate-look-oracle.mjs" "$tmp/look-oracle.json"
swiftc -O -swift-version 5 -parse-as-library "$here/../BodyKitSelection.swift" "$here/../BodyLookBook.swift" "$here/AppearanceLookChecks.swift" -o "$tmp/look-checks"
"$tmp/look-checks" "$tmp/look-oracle.json"
