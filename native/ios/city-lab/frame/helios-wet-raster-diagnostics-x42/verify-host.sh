#!/bin/bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);old="$here/../helios-wet-raster-x40";world="$here/../../world"
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT;ulimit -c 0 || true
python3 "$here/prepare.py" "$tmp/AppleRasterDiagnostics.swift"
"${SWIFTC:-swiftc}" -frontend -parse -swift-version 5 "$tmp/AppleRasterDiagnostics.swift"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -parse-as-library -swift-version 5 -module-cache-path "$tmp/modules" \
 "$world/CityTileArchive.swift" "$old/RasterHalf.swift" "$here/RasterDiagnostics.swift" "$here/HostChecks.swift" -o "$tmp/check"
"$tmp/check" > "$tmp/stdout" 2> "$tmp/stderr"
cat "$tmp/stdout";cat "$tmp/stderr"
grep -q 'X42_RASTER_FAIL frame=792 gate=aaColor count=1 first=x=5 y=7 pixel=285 lane=1 word=1141 expected=0x3c00 actual=0x3c01' "$tmp/stderr"
grep -q 'X42_RASTER_HASH frame=792 A.color=' "$tmp/stderr"
grep -q 'X42_RASTER_FRAME frame=792.*result=FAIL' "$tmp/stderr"
