#!/bin/sh
# Portable Foundation host checks only. Requires exact upstream source ref.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
frame="$here/.."
world="$frame/../world"
assets="$frame/../../renderer/assets/contract"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT HUP INT TERM
node "$here/palm-source-witness.mjs" --check
swiftc -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library \
  "$world/CityTileArchive.swift" "$assets/NativeAssetCatalog.swift" "$frame/CityFrameBinding.swift" "$here/CityFrameChecks.swift" -o "$tmp/checks"
"$tmp/checks" "$world/fixtures/HeliosOrbitalTiles.json" "$assets/catalog.v1.json" "$frame/fixtures/PalmPlacements.json"
