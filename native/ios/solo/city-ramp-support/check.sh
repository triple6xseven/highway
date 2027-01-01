#!/usr/bin/env bash
# HIGHWAY_CHECKOUT GRAPH_HARDENED RAMP_COMPONENT_DIR OLD41_JSON HEIGHT_ROOT
set -euo pipefail
here="$(cd "$(dirname "$0")"&&pwd)"
repo="$(cd "$1"&&pwd)";graph="$(cd "$2"&&pwd)";ramp="$(cd "$3"&&pwd)"
archive="$(realpath "$4")";height="$(cd "$5"&&pwd)"
out="$(mktemp -d)";trap 'rm -rf "$out"' EXIT
mkdir "$out/pinned" "$out/ramp"
git -C "$repo" archive 9c9b6057e748332cb172de3b7a96a4158debb9c6 src package.json | tar -xf - -C "$out/pinned"
cp "$ramp/export.mjs" "$out/ramp/export.mjs"
node "$out/ramp/export.mjs" "$repo" "$out/pinned" "$archive" > "$out/ramp/receipt.json"
cmp "$out/ramp/CitySourceRampData.generated.swift" "$ramp/CitySourceRampData.generated.swift"
cp "$here/export.mjs" "$out/export.mjs"
node "$out/export.mjs" "$repo" "$out/pinned" "$out/ramp/golden.bin" "$out/ramp/manifest.json"
python3 "$here/extract-old.py" "$graph" "$out/OldCityReference.swift"
cp "$here/main.swift.txt" "$out/main.swift"
cp "$here/window-check.swift.txt" "$out/window-check.swift"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -swift-version 5 \
  "$graph/CityTileArchive.swift" "$graph/CityFullHeightStore.swift" \
  "$ramp/CitySourceRampFloor.swift" "$ramp/CitySourceRampData.generated.swift" \
  "$here/CityRampSupportPreparation.swift" "$out/OldCityReference.swift" "$out/main.swift" -o "$out/check"
"$out/check" "$out/golden.bin"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -parse-as-library -swift-version 5 \
  -DHIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE -DHIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE \
  -DHIGHWAY_CITY_EXPANDED_41_SCOPE_QUALIFICATION \
  "$graph/CityTileArchive.swift" "$graph/CityFullHeightStore.swift" \
  "$ramp/CitySourceRampFloor.swift" "$ramp/CitySourceRampData.generated.swift" \
  "$here/CityRampSupportPreparation.swift" "$out/window-check.swift" -o "$out/window-check"
"$out/window-check" "$archive" "$height"
