#!/usr/bin/env bash
# CHECKOUT GRAPH CURB_COMPONENT RAMP_COMPONENT FLIGHT_COMPONENT TYPED_COMPONENT FORCE_COMPONENT OLD41_ARCHIVE FULL_HEIGHT_BIN HEIGHT_MANIFEST BENDS_BIN
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd)
repo=$(realpath "$1");graph=$(realpath "$2");curb=$(realpath "$3");ramp=$(realpath "$4");flight=$(realpath "$5");typed=$(realpath "$6");force=$(realpath "$7");archive=$(realpath "$8");height=$(realpath "$9");manifest=$(realpath "${10}");bends=$(realpath "${11}")
out=$(mktemp -d);trap 'rm -rf "$out"' EXIT
mkdir "$out"/{pinned,flight,forces,support,host,stunt,extended}
git -C "$repo" archive 9c9b6057e748332cb172de3b7a96a4158debb9c6 src package.json | tar -xf - -C "$out/pinned"
cp "$flight/capture.mjs" "$out/flight/capture.mjs"
node "$out/flight/capture.mjs" "$repo" "$out/pinned" "$archive"
cmp "$out/flight/receipt.json" "$flight/receipt.json"
cp "$force/capture.mjs" "$out/forces/capture.mjs"
node "$out/forces/capture.mjs" "$repo" "$out/pinned" "$out/flight"
cmp "$out/forces/force-receipt.json" "$force/force-receipt.json"
node "$here/export.mjs" "$repo" "$out/pinned" "$out/flight" "$archive" "$out/support"
for f in receipt.json sunrise-support.json owner-{134,135,152,153,170,171,188,189}.json;do cmp "$out/support/$f" "$here/$f";done
printf '%s  %s\n' 0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a "$height" 2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42 "$manifest" 2a7c98b6301460c2a99492e48219496c6d7f6f7e949a9bf2372a2d96897afbc8 "$bends" |sha256sum -c -
python3 "$force/generate-stunt.py" "$graph" "$out/stunt"
for f in CityStuntRamp{Controls,Tyres}.generated.swift;do cmp "$out/stunt/$f" "$force/$f";done
python3 "$force/extract-host.py" "$graph" "$out/host"
python3 "$here/extend-owner.py" "$typed" "$force" "$out/extended"
python3 - "$flight/main.swift.txt" "$typed/main.swift.txt" "$force/main.swift.txt" "$out" <<'PY'
from pathlib import Path
import sys
a,b,c,o=map(Path,sys.argv[1:]);s=a.read_text();(o/'Decode.swift').write_text(s[:s.index('let solver=try F()')])
s=b.read_text();(o/'DecodeTyped.swift').write_text(s[:s.index('struct Metrics {')])
s=c.read_text();(o/'DecodeForce.swift').write_text(s[:s.index('@main struct Check')])
PY
cp "$here/main.swift.txt" "$out/Checks.swift"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -parse-as-library -swift-version 5 \
 "$graph"/{CityTileArchive.swift,CityFullHeightStore.swift,PassSuspension.swift,PassSuspensionData.generated.swift,PassDrivetrain.swift,StockPassData.generated.swift,TickClock.swift,PassReferenceTrig.swift,PassMotion.swift,PassMotionData.generated.swift,PassAssists.swift,PassAssistData.generated.swift,PassTires.swift,StockPassTireData.generated.swift,PassSessionData.generated.swift,Node24RelaxationExp.swift,TidalSignedMotion.swift,TidalAirControls.swift,TidalFlightTyres.swift} \
 "$curb"/{CitySourceCurb.swift,CitySourceCurbData.generated.swift} "$ramp"/{CitySourceRampFloor.swift,CitySourceRampData.generated.swift} "$flight/CityCenteredRampFlight.swift" \
 "$out"/extended/*.swift "$out"/host/*.swift "$out"/stunt/*.swift "$out"/{Decode.swift,DecodeTyped.swift,DecodeForce.swift,Checks.swift} \
 "$here"/{CitySunriseSupportArchive.swift,CitySunriseRouteCandidate.swift} -o "$out/check"
"$out/check" "$out/support" "$out/flight" "$out/forces" "$height" "$manifest" "$bends"
