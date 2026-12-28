#!/usr/bin/env bash
# Qualification-only. This does not create or alter any shipping resource.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
terrain="$(dirname "$here")"
lab="$(cd "$terrain/../.." && pwd)"
if [[ $# != 1 || ! -d "$1" ]]; then
    echo 'Usage: verify-advanced-static-source.sh <existing verified CityPracticeAdvancedAssetsV1 physical folder>' >&2
    exit 64
fi
physical="$(cd "$1" && pwd)"
temp="$(mktemp -d)"
trap 'rm -rf "$temp"' EXIT
node "$here/qualify-advanced-static-source.mjs" --check "$physical" "$temp/actual.json" "$temp/six-negative-only"
node "$here/qualify-advanced-static-source.mjs" --check "$physical" "$temp/second.json"
cmp "$temp/actual.json" "$temp/second.json"
"${SWIFTC:-swiftc}" -O -module-cache-path "$temp/modules" -swift-version 5 -parse-as-library \
    -D HIGHWAY_CITY_TERRAIN_HOST_ONLY "$lab/world/CityTileArchive.swift" "$terrain/CityTerrainPack.swift" \
    "$here/CityTerrainNegativeChecks.swift" -o "$temp/checks"
"$temp/checks" "$terrain/fixtures" "$temp/six-negative-only"
# Negative producer identity using only a disposable copy of the exact
# physical archive; neither the actual package nor its source is changed.
mutant="$temp/mutants/CityPracticeAdvancedAssetsV1"
mkdir -p "$mutant"
cp "$physical/terrain-west.json" "$physical/traffic-registry.json" "$mutant/"
python3 - "$mutant/terrain-west.json" <<'PY'
from pathlib import Path
import sys
p=Path(sys.argv[1]);b=bytearray(p.read_bytes());b[-1]^=1;p.write_bytes(b)
PY
if node "$here/qualify-advanced-static-source.mjs" --check "$mutant" "$temp/mutant.json" >"$temp/mutant.log" 2>&1; then
    echo 'Corrupt physical source archive unexpectedly accepted' >&2
    exit 1
fi
[[ ! -e "$temp/mutant.json" ]]
grep -q 'resource SHA mismatch: terrain-west.json' "$temp/mutant.log"
echo 'CITY_ADVANCED_STATIC_SOURCE_NEGATIVE_PASS corruptPhysicalRejected=true'
