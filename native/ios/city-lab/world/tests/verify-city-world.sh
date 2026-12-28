#!/bin/sh
# Actual bundled City JS and portable Foundation Swift. No app, Metal,
# network/signing, rendering asset or physical-device claim.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -f "$tmp/oracle.json" "$tmp/checks"; rmdir "$tmp"' EXIT
node "$here/export-city-oracle.mjs" --check "$tmp/oracle.json"
swiftc -O -swift-version 5 -parse-as-library "$here/../CityTileArchive.swift" "$here/CityTileChecks.swift" -o "$tmp/checks"
"$tmp/checks" "$here/../fixtures/HeliosOrbitalTiles.json" "$tmp/oracle.json"
