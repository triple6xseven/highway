#!/bin/bash
set -euo pipefail
[[ $# == 5 ]] || { echo 'building root, advanced-source.json, X32 material.json, source-selection.json, original population witness' >&2;exit 2; }
here=$(cd "$(dirname "$0")"&&pwd);world="$here/../..";frame="$world/../frame";terrain="$frame/terrain";tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT;ulimit -c 0 || true
[[ $(sha256sum "$2"|cut -d' ' -f1) == af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e ]]
[[ $(sha256sum "$3"|cut -d' ' -f1) == f89eab56e91dd80545950b7f63bb5c98560b9da27bc26cbfc9837cf37f97e79c ]]
[[ $(sha256sum "$4"|cut -d' ' -f1) == e336c7cfd48ceafbf2ad52f78d359b4596d007a175fa953302ddbc7697d84ae0 ]]
[[ $(sha256sum "$5"|cut -d' ' -f1) == 250e873d1e493b7291a8199239247b5bf3897fcbbb5d181244f79a1472cd7ef2 ]]
files=("$world/CityTileArchive.swift" "$terrain/CityTerrainPack.swift" "$terrain/metal/CityStockTerrainContract.swift" "$terrain/visual-context-selection/CityTerrainVisualSelection.swift" "$world/street-advert-texture/CityStreetAdvertAtlas.swift" "$here/BuildingChecks.swift")
"${SWIFTC:-swiftc}" -O -whole-module-optimization -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY "${files[@]}" "$here/../CityBuildingsVisualPack.swift" -o "$tmp/check"
"$tmp/check" "$@"
if [[ ${HIGHWAY_X34_BUILDING_MUTANTS:-1} != 0 ]];then
python3 - "$here/../CityBuildingsVisualPack.swift" "$tmp" <<'PY'
from pathlib import Path
import sys
s=Path(sys.argv[1]).read_text();p=Path(sys.argv[2]);mutants={'fullTile':('let start=first/6*192,stop=','let start=0,stop='),'reverseSort':('return a.clipZ<b.clipZ','return a.clipZ>b.clipZ')}
for n,(a,b) in mutants.items():
 assert s.count(a)==1,n;(p/(n+'.swift')).write_text(s.replace(a,b,1))
PY
for mutant in fullTile reverseSort;do
 "${SWIFTC:-swiftc}" -O -whole-module-optimization -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY "${files[@]}" "$tmp/$mutant.swift" -o "$tmp/check"
 if "$tmp/check" "$@" >"$tmp/$mutant.log" 2>&1;then echo "compiled bad $mutant admitted" >&2;exit 1;fi
 case "$mutant" in fullTile) expected='exact original tile/window/material';;reverseSort) expected='original Three opaque tile sort';;esac
 grep -F "$expected" "$tmp/$mutant.log"|head -1;echo "rejected compiled $mutant"
done
fi
