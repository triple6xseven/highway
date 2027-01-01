#!/usr/bin/env bash
# check.sh HIGHWAY_CHECKOUT GRAPH_HARDENED OLD41_ARCHIVE_JSON
set -euo pipefail
here="$(cd "$(dirname "$0")"&&pwd)"
repo="$(cd "$1"&&pwd)"
graph="$(cd "$2"&&pwd)"
archive="$(realpath "$3")"
# Export a fresh tracked-source copy (no local modifications/other dependencies).
mkdir -p "$here/pinned"
git -C "$repo" archive 9c9b6057e748332cb172de3b7a96a4158debb9c6 src package.json | tar -xf - -C "$here/pinned"
node "$here/export.mjs" "$repo" "$archive" > "$here/receipt.json"
python3 "$here/test-extract.py" "$graph"
out="$(mktemp -d)";trap 'rm -rf "$out"' EXIT
cp "$here/Old41.swift.txt" "$out/Old41.swift";cp "$here/main.swift.txt" "$out/main.swift"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -swift-version 5 \
  "$graph/CityTileArchive.swift" "$graph/CityFullHeightStore.swift" \
  "$here/CitySourceCurb.swift" "$here/CitySourceCurbData.generated.swift" "$out/Old41.swift" "$out/main.swift" -o "$out/check"
"$out/check" "$here/golden.bin"
