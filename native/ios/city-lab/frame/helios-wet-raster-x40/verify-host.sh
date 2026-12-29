#!/bin/bash
set -euo pipefail
[[ $# == 1 ]] || { echo 'argument: CityComposedVisualAssetsV1 root';exit 2; }
here=$(cd "$(dirname "$0")"&&pwd);assets=$(cd "$1"&&pwd);tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT;ulimit -c 0 || true
world="$here/../../world";terrain="$here/../terrain"
gzip -dc "$here/SourceRaster.v1.json.gz" >"$tmp/source-raster.json"
# Linux has the independent Float16 conversion. Intel macOS does not.
if [[ $(uname -s) == Linux ]];then
 "${SWIFTC:-swiftc}" -O -parse-as-library -swift-version 5 -module-cache-path "$tmp/modules" "$here/RasterHalf.swift" "$here/HalfChecks.swift" -o "$tmp/half-check"
 "$tmp/half-check"
fi
"${SWIFTC:-swiftc}" -O -whole-module-optimization -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules" \
 "$world/CityTileArchive.swift" "$terrain/visual-context-selection/CityTerrainVisualSelection.swift" "$terrain/visual-context-resource/CityTerrainVisualResource.swift" \
 "$here/RasterFixture.swift" "$here/HostRasterChecks.swift" -o "$tmp/check"
"$tmp/check" "$tmp/source-raster.json" "$assets"
python3 - "$tmp/source-raster.json" "$tmp" <<'PY'
from pathlib import Path
import sys
a=Path(sys.argv[1]).read_bytes();p=Path(sys.argv[2])
(p/'short.json').write_bytes(a[:-1])
(p/'changed.json').write_bytes(a[:100]+bytes([a[100]^1])+a[101:])
PY
for name in short changed;do
 if "$tmp/check" "$tmp/$name.json" "$assets" >"$tmp/reject.log" 2>&1;then echo "mutated fixture admitted: $name" >&2;exit 1;fi
 grep -m1 'X40RasterError.source' "$tmp/reject.log"
done
