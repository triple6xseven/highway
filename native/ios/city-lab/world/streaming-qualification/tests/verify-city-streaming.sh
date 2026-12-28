#!/bin/sh
# Exact source-generated, bounded new data-only packs; no runtime app.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
world="$here/../.."
tmp=$(mktemp -d)
trap 'rm -f "$tmp/ring.json" "$tmp/seam.json" "$tmp/oracle.json" "$tmp/checks"; rmdir "$tmp"' EXIT
node "$here/export-streaming-oracle.mjs" --check "$tmp/ring.json" "$tmp/seam.json" "$tmp/oracle.json"
swiftc -O -swift-version 5 -parse-as-library "$world/CityTileArchive.swift" "$here/../CityStreamingDigest.swift" "$here/../CityStreamingArchive.swift" "$here/CityStreamingChecks.swift" -o "$tmp/checks"
"$tmp/checks" "$tmp/ring.json" "$tmp/seam.json" "$world/fixtures/HeliosOrbitalTiles.json" "$tmp/oracle.json"
