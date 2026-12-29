#!/bin/sh
# Validate an already captured canonical resource; does not need network or browser.
set -eu
[ "$#" = 1 ] || { echo 'provide external pack directory' >&2; exit 2; }
here=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT HUP INT TERM
swiftc -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library "$here/../CityTileArchive.swift" "$here/CityStreetAdvertAtlas.swift" "$here/CityStreetAdvertMetal.swift" "$here/tests/AtlasChecks.swift" -o "$tmp/check-atlas"
"$tmp/check-atlas" "$1"
