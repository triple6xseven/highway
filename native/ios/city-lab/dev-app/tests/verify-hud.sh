#!/bin/bash
set -euo pipefail
d=$(cd "$(dirname "$0")/.." && pwd); input="$d/../../platform/input"
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
"${SWIFTC:-swiftc}" -swift-version 5 -parse-as-library -module-cache-path "$tmp/cache" \
    "$input/LandscapeArrowInput.swift" "$input/LandscapeArrowData.generated.swift" \
    "$input/surface/ArrowTouchDispatch.swift" "$input/surface/ArrowSurfaceLayout.swift" \
    "$d/CityDevController.swift" "$d/tests/CityDevHUDChecks.swift" -o "$tmp/hud"
"$tmp/hud"
