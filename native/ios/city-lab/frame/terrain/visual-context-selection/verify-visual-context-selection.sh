#!/bin/bash
# New additive source + native CPU gate. No existing source edits or renderer.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
world="$here/../../../world"
swiftc=${SWIFTC:-swiftc}
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
node "$here/generate-source-witness.mjs" "$tmp/TerrainRegions.bin" "$tmp/SourceWitness.json"
# Optional independent producer owner output. This gate regenerates its own
# region bytes from original Three source and never writes to the producer.
if [[ $# -eq 1 ]]; then
    cmp "$tmp/TerrainRegions.bin" "$1/TerrainRegions.bin"
    echo 'CITY_TERRAIN_PRODUCER_REGION_EXACT_PASS bytes=41472'
elif [[ $# -ne 0 ]]; then
    echo 'Usage: verify-visual-context-selection.sh [exact separate producer pack]' >&2;exit 64
fi
flags=(-O -whole-module-optimization -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules")
owner="$here/CityTerrainVisualSelection.swift"
checks="$here/CityTerrainVisualSelectionChecks.swift"
"$swiftc" --version
"$swiftc" "${flags[@]}" "$world/CityTileArchive.swift" "$owner" "$checks" -o "$tmp/good"
for run in 1 2 3; do
    echo "CITY_TERRAIN_SELECTION_PROCESS $run"
    "$tmp/good" "$tmp/TerrainRegions.bin" "$tmp/SourceWitness.json"
done
# Compile deliberately wrong selectors/epoch keys into separate programs.
# A compile failure or fixture/hash failure is not negative evidence.
python3 - "$owner" "$tmp" <<'PY'
from pathlib import Path
import sys
s=Path(sys.argv[1]).read_text()
dst=Path(sys.argv[2])
for name,left,right in [
    ('wrongLOD','level=reg.coarse<threshold ? 3:reg.full<threshold ? 2:1','level=1'),
    ('tickOnly','latest.input==input {hitCount','latest.input.tick==input.tick {hitCount'),
    ('noCut','let next=Run(token:UUID());run=next;current=nil;return next\n    }\n    @discardableResult func retire','return previous\n    }\n    @discardableResult func retire'),
]:
    if s.count(left)!=1: raise ValueError('mutation anchor '+name)
    (dst/(name+'.swift')).write_text(s.replace(left,right,1))
PY
for mutant in wrongLOD tickOnly noCut; do
    case "$mutant" in
      wrongLOD) expected='source ordered bin parity';;
      tickOnly) expected='previous changed view retired';;
      noCut) expected='same-clock cut did not retire previous selection';;
    esac
    "$swiftc" "${flags[@]}" "$world/CityTileArchive.swift" "$tmp/$mutant.swift" "$checks" -o "$tmp/bad"
    if "$tmp/bad" "$tmp/TerrainRegions.bin" "$tmp/SourceWitness.json" >"$tmp/bad.log" 2>&1; then
      echo "unexpected green: $mutant" >&2;exit 1
    fi
    grep -Fq "$expected" "$tmp/bad.log" || { cat "$tmp/bad.log" >&2;exit 1; }
    echo "CITY_TERRAIN_SELECTION_NEGATIVE_PASS $mutant $expected"
done
