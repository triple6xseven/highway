#!/usr/bin/env bash
# check.sh HIGHWAY_CHECKOUT GRAPH_HARDENED RAMP_COMPONENT_DIR OLD41_ARCHIVE_JSON
set -euo pipefail
here="$(cd "$(dirname "$0")"&&pwd)"
repo="$(cd "$1"&&pwd)";graph="$(cd "$2"&&pwd)";ramp="$(cd "$3"&&pwd)";archive="$(realpath "$4")"
out="$(mktemp -d)";trap 'rm -rf "$out"' EXIT
mkdir "$out/pinned"
git -C "$repo" archive 9c9b6057e748332cb172de3b7a96a4158debb9c6 src package.json | tar -xf - -C "$out/pinned"
cp "$here/capture.mjs" "$out/capture.mjs"
node "$out/capture.mjs" "$repo" "$out/pinned" "$archive"
cmp "$out/receipt.json" "$here/receipt.json"
cp "$here/main.swift.txt" "$out/main.swift"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -swift-version 5 \
  "$graph/CityTileArchive.swift" "$graph/CityFullHeightStore.swift" \
  "$graph/PassSuspension.swift" "$graph/PassSuspensionData.generated.swift" \
  "$graph/PassDrivetrain.swift" "$graph/StockPassData.generated.swift" \
  "$graph/TickClock.swift" "$graph/PassReferenceTrig.swift" \
  "$ramp/CitySourceRampFloor.swift" "$ramp/CitySourceRampData.generated.swift" \
  "$here/CityCenteredRampFlight.swift" "$out/main.swift" -o "$out/check"
"$out/check" "$out/sunrise-ground.json" "$out/skyglass-roof.json" "$out/roofline-lift.json"
if [[ $# == 5 ]]; then
    height="$(cd "$5"&&pwd)"
    cp "$here/window-route-check.swift.txt" "$out/window-route-check.swift"
    "${SWIFTC:-swiftc}" -O -whole-module-optimization -parse-as-library -swift-version 5 \
      -DHIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE -DHIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE \
      -DHIGHWAY_CITY_EXPANDED_41_SCOPE_QUALIFICATION \
      "$graph/CityTileArchive.swift" "$graph/CityFullHeightStore.swift" "$out/window-route-check.swift" -o "$out/window-check"
    "$out/window-check" "$archive" "$height" "$out/sunrise-ground.json" "$out/skyglass-roof.json" "$out/roofline-lift.json"
fi
