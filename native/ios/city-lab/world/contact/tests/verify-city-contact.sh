#!/bin/sh
# Actual original pinned JS and Foundation Swift contact query parity.
# No app, graphics, full body dynamics, driving or Apple-device claim.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
world="$here/../.."
tmp=$(mktemp -d)
trap 'rm -f "$tmp/oracle.json" "$tmp/checks"; rmdir "$tmp"' EXIT
node "$here/generate-contact-oracle.mjs" "$tmp/oracle.json"
swiftc -O -swift-version 5 -parse-as-library "$world/CityTileArchive.swift" "$world/contact/CityContact.swift" "$here/CityContactChecks.swift" -o "$tmp/checks"
"$tmp/checks" "$world/fixtures/HeliosOrbitalTiles.json" "$tmp/oracle.json"
