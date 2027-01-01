#!/usr/bin/env bash
# HIGHWAY_CHECKOUT GRAPH_HARDENED RAMP_COMPONENT_DIR FLIGHT_COMPONENT_DIR TYPED_COMPONENT_DIR OLD41_ARCHIVE_JSON
set -euo pipefail
here="$(cd "$(dirname "$0")"&&pwd)"
repo="$(cd "$1"&&pwd)";graph="$(cd "$2"&&pwd)";ramp="$(cd "$3"&&pwd)";flight="$(cd "$4"&&pwd)";typed="$(cd "$5"&&pwd)";archive="$(realpath "$6")"
out="$(mktemp -d)";trap 'rm -rf "$out"' EXIT
mkdir "$out/pinned" "$out/flight" "$out/forces" "$out/host" "$out/stunt"
git -C "$repo" archive 9c9b6057e748332cb172de3b7a96a4158debb9c6 src package.json | tar -xf - -C "$out/pinned"
cp "$flight/capture.mjs" "$out/flight/capture.mjs"
node "$out/flight/capture.mjs" "$repo" "$out/pinned" "$archive"
cmp "$out/flight/receipt.json" "$flight/receipt.json"
cp "$here/capture.mjs" "$out/forces/capture.mjs"
node "$out/forces/capture.mjs" "$repo" "$out/pinned" "$out/flight"
cmp "$out/forces/force-receipt.json" "$here/force-receipt.json"
python3 "$here/generate-stunt.py" "$graph" "$out/stunt"
cmp "$out/stunt/CityStuntRampControls.generated.swift" "$here/CityStuntRampControls.generated.swift"
cmp "$out/stunt/CityStuntRampTyres.generated.swift" "$here/CityStuntRampTyres.generated.swift"
python3 "$here/extract-host.py" "$graph" "$out/host"
python3 - "$flight/main.swift.txt" "$typed/main.swift.txt" "$out" <<'PY'
from pathlib import Path
import sys
a,b,o=map(Path,sys.argv[1:]);s=a.read_text();(o/'Decode.swift').write_text(s[:s.index('let solver=try F()')])
s=b.read_text();(o/'DecodeTyped.swift').write_text(s[:s.index('struct Metrics {')])
PY
cp "$here/main.swift.txt" "$out/Checks.swift"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -parse-as-library -swift-version 5 \
  "$graph"/{CityTileArchive.swift,CityFullHeightStore.swift,PassSuspension.swift,PassSuspensionData.generated.swift,PassDrivetrain.swift,StockPassData.generated.swift,TickClock.swift,PassReferenceTrig.swift,PassMotion.swift,PassMotionData.generated.swift,PassAssists.swift,PassAssistData.generated.swift,PassTires.swift,StockPassTireData.generated.swift,PassSessionData.generated.swift,Node24RelaxationExp.swift,TidalSignedMotion.swift,TidalAirControls.swift,TidalFlightTyres.swift} \
  "$ramp"/{CitySourceRampFloor.swift,CitySourceRampData.generated.swift} "$flight/CityCenteredRampFlight.swift" "$typed/CityAuthoredRampFlightCandidate.swift" \
  "$out"/host/*.swift "$out"/stunt/*.swift "$here/CityRampForcePhase.swift" "$out"/{Decode.swift,DecodeTyped.swift,Checks.swift} -o "$out/check"
"$out/check" "$out/flight" "$out/forces"
