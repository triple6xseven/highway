#!/bin/bash
set -euo pipefail
D="$(cd "$(dirname "$0")"&&pwd)"
SRC="$1"; O="$2"
mkdir -p "$O"
test "$(shasum -a 256 "$SRC"|cut -d' ' -f1)" = 4b6d1f45063c166d0592ad0d42db8cdccecf72858982e716783a7582d2f69246
python3 - "$SRC" "$O/mutant-diagnostic.metal" <<'PY'
from pathlib import Path
import sys
a,b=map(Path,sys.argv[1:]);s=a.read_text();old='if(src.time.w>.002f){';assert s.count(old)==1
b.write_text(s.replace(old,'if(false){'))
PY
xcrun -sdk macosx metal -std=metal2.3 -c "$SRC" -o "$O/original.air"
xcrun -sdk macosx metallib "$O/original.air" -o "$O/original.metallib"
xcrun -sdk macosx metal -std=metal2.3 -c "$O/mutant-diagnostic.metal" -o "$O/mutant.air"
xcrun -sdk macosx metallib "$O/mutant.air" -o "$O/mutant.metallib"
xcrun -sdk macosx swiftc -O -parse-as-library "$D/SkyReefMetalSourceProbe.swift" -o "$O/probe"
"$O/probe" "$D/captures/states.json" "$D/fixtures" "$O/original.metallib" "$O/mutant.metallib"
