#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd)
repo=$(cd "$1"&&pwd); base51=$(cd "$2"&&pwd); g=$(cd "$3"&&pwd)
work=$(mktemp -d "${TMPDIR:-/tmp}/tidal-refusal-check.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
python3 -B "$here/overlay.py" "$g" "$work/graph"
cp "$here/Checks.swift.txt" "$work/Checks.swift"
"${SWIFTC:-swiftc}" -O -parse-as-library "$work/graph/TidalLiveDiagnostics.swift" "$work/Checks.swift" -o "$work/check"
"$work/check"
"${SWIFTC:-swiftc}" -frontend -parse -swift-version 5 -DHIGHWAY_TIDAL_LIVE_CANDIDATE "$work/graph/TidalSportSession.swift" "$work/graph/TidalLiveController.swift" "$work/graph/TidalLiveDiagnostics.swift"
python3 -B "$repo/native/ios/nextgen-sport/project-source.py" "$base51" "$work/force"
python3 - "$work" <<'PY'
from pathlib import Path
import sys
w=Path(sys.argv[1]);s=(w/'graph/TidalSportSession.swift').read_text();assert s.count('TidalSportSession')==1
(w/'DiagnosticSession.swift').write_text(s.replace('TidalSportSession','DiagnosticTidalSportSession'))
PY
cp "$here/ActualChecks.swift.txt" "$work/ActualChecks.swift"
files=()
for f in WorldTopology TidalSwitchyard AfterglowRoadSurface AfterglowRoadMeshPatch TidalBiomeField TidalDistrictMesh TidalWorldSurface TidalObstacleField TidalSportSession TidalGroundedImpact TidalPreparedDistrict; do files+=("$g/$f.swift"); done
"${SWIFTC:-swiftc}" -O -whole-module-optimization -swift-version 5 -parse-as-library "$work/force/"*.swift "${files[@]}" "$work/DiagnosticSession.swift" "$work/ActualChecks.swift" -o "$work/actual"
"$work/actual"
