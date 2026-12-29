#!/bin/bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);frame="$here/..";world="$frame/../world";terrain="$frame/terrain"
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT;ulimit -c 0 || true
python3 "$here/prepare.py" --prepare "$tmp/proof"
files=("$world/CityTileArchive.swift" "$terrain/CityTerrainPack.swift" "$terrain/metal/CityStockTerrainContract.swift" "$terrain/visual-context-selection/CityTerrainVisualSelection.swift" "$world/street-advert-texture/CityStreetAdvertAtlas.swift" "$world/city-buildings-visual-x34/CityBuildingsVisualPack.swift" "$here/CityHeliosFacadeSupplement.swift" "$here/HostChecks.swift")
compile(){ "${SWIFTC:-swiftc}" -O -whole-module-optimization -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY "${files[@]}" "$1" -o "$tmp/check";}
compile "$here/CityHeliosFacadeHostPlan.swift"
"$tmp/check" "$tmp/proof"
if [[ ${X36_NEGATIVE_MUTANT:-1} != 0 ]];then
 python3 - "$here/CityHeliosFacadeHostPlan.swift" "$tmp/BadPlan.swift" <<'PY'
from pathlib import Path
import sys
a=Path(sys.argv[1]).read_text();old='let start=first/6*192,stop=';assert a.count(old)==1
Path(sys.argv[2]).write_text(a.replace(old,'let start=0,stop=',1))
PY
 compile "$tmp/BadPlan.swift"
 if "$tmp/check" "$tmp/proof" > "$tmp/mutant.log" 2>&1;then echo 'bad full-tile plan admitted' >&2;exit 1;fi
 grep -m1 'direct original ordered draw equality' "$tmp/mutant.log"
 echo 'rejected compiled full-tile range mutant'
fi
