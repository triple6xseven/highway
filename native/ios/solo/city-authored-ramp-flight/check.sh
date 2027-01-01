#!/usr/bin/env bash
# HIGHWAY_CHECKOUT GRAPH_HARDENED RAMP_COMPONENT_DIR FLIGHT_COMPONENT_DIR OLD41_ARCHIVE_JSON
set -euo pipefail
here="$(cd "$(dirname "$0")"&&pwd)"
repo="$(cd "$1"&&pwd)";graph="$(cd "$2"&&pwd)";ramp="$(cd "$3"&&pwd)";flight="$(cd "$4"&&pwd)";archive="$(realpath "$5")"
out="$(mktemp -d)";trap 'rm -rf "$out"' EXIT
mkdir "$out/pinned" "$out/flight" "$out/forces"
git -C "$repo" archive 9c9b6057e748332cb172de3b7a96a4158debb9c6 src package.json | tar -xf - -C "$out/pinned"
cp "$flight/capture.mjs" "$out/flight/capture.mjs"
node "$out/flight/capture.mjs" "$repo" "$out/pinned" "$archive"
cmp "$out/flight/receipt.json" "$flight/receipt.json"
cp "$here/capture-forces.mjs" "$out/forces/capture-forces.mjs"
node "$out/forces/capture-forces.mjs" "$repo" "$out/pinned" "$out/flight"
cmp "$out/forces/force-receipt.json" "$here/force-receipt.json"
python3 "$here/extract-types.py" "$graph" "$out/ActualCityMotionTypes.swift"
python3 - "$flight/main.swift.txt" "$out/Decode.swift" <<'PY'
from pathlib import Path
import sys
a,b=map(Path,sys.argv[1:]);s=a.read_text();b.write_text(s[:s.index('let solver=try F()')])
PY
cp "$here/main.swift.txt" "$out/Checks.swift"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -parse-as-library -swift-version 5 \
  "$graph/CityTileArchive.swift" "$graph/CityFullHeightStore.swift" \
  "$graph/PassSuspension.swift" "$graph/PassSuspensionData.generated.swift" "$graph/PassDrivetrain.swift" \
  "$graph/StockPassData.generated.swift" "$graph/TickClock.swift" "$graph/PassReferenceTrig.swift" \
  "$graph/PassMotion.swift" "$graph/PassMotionData.generated.swift" "$graph/PassAssists.swift" \
  "$graph/PassAssistData.generated.swift" "$graph/TidalSignedMotion.swift" \
  "$ramp/CitySourceRampFloor.swift" "$ramp/CitySourceRampData.generated.swift" "$flight/CityCenteredRampFlight.swift" \
  "$here/CityAuthoredRampFlightCandidate.swift" "$out/ActualCityMotionTypes.swift" "$out/Decode.swift" "$out/Checks.swift" -o "$out/check"
"$out/check" "$out/flight" "$out/forces"
