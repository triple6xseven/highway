#!/usr/bin/env bash
# check.sh HIGHWAY_CHECKOUT GRAPH_HARDENED OLD41_ARCHIVE_JSON
set -euo pipefail
here="$(cd "$(dirname "$0")"&&pwd)"
repo="$(cd "$1"&&pwd)";graph="$(cd "$2"&&pwd)";archive="$(realpath "$3")"
out="$(mktemp -d)";trap 'rm -rf "$out"' EXIT
mkdir "$out/pinned"
git -C "$repo" archive 9c9b6057e748332cb172de3b7a96a4158debb9c6 src package.json | tar -xf - -C "$out/pinned"
node "$here/export.mjs" "$repo" "$out/pinned" "$archive" > "$here/receipt.json"
cp "$here/main.swift.txt" "$out/main.swift"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -swift-version 5 \
  "$graph/CityTileArchive.swift" "$graph/CityFullHeightStore.swift" \
  "$here/CitySourceRampFloor.swift" "$here/CitySourceRampData.generated.swift" "$out/main.swift" -o "$out/check"
"$out/check" "$here/golden.bin"
