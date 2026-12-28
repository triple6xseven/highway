#!/bin/sh
# Portable source/Swift mesh qualification. Set HIGHWAY_NODE_MODULES to the
# checkout's exact npm-installed module directory when working sparsely.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
terrain="$here/..";world="$terrain/../../world"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT HUP INT TERM
node "$here/source-terrain.mjs" --check "$tmp/oracle.json"
swiftc -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library -D HIGHWAY_CITY_TERRAIN_HOST_ONLY \
 "$world/CityTileArchive.swift" "$terrain/CityTerrainPack.swift" "$here/TerrainChecks.swift" -o "$tmp/checks"
"$tmp/checks" "$terrain/fixtures" "$world/fixtures/HeliosOrbitalTiles.json" "$tmp/oracle.json"
