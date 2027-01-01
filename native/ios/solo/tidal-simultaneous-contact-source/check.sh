#!/usr/bin/env bash
# EXACT_SELECTED48_GRAPH EXACT_PROJECTED_FORCE_GRAPH AIRBORNE_CONTACT_SOURCE STOCK_BASE_JSON STOCK_MATERIAL_JSON
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);graph=$(realpath "$1");force=$(realpath "$2");contact=$(realpath "$3");base=$(realpath "$4");materials=$(realpath "$5")
out=$(mktemp -d);trap 'rm -rf "$out"' EXIT
python3 - "$graph" "$force" <<'PY'
import sys,hashlib,json
from pathlib import Path
pins=[(344,'04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f'),(25,'754c1ecfbc185d388c266d90940103deeb612551c592b1f625a926f93751fbc0')]
for p,(count,want) in zip(map(Path,sys.argv[1:]),pins):
 files={n.name:hashlib.sha256(n.read_bytes()).hexdigest() for n in p.iterdir()};assert len(files)==count and hashlib.sha256((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()==want,p
PY
printf '%s  %s\n' fea4ffb961e1d34d63f6b27605bb9bf5c3b168eb9a4673211ca1c621f49fa3a8 "$contact" 3f818304af4fea4e524cf86d69e5c8757aaf7b44bcffe33037891f7c2cc46dca "$base" 26f39f7fe56b844365c1a4d0de5b8350d04a5f13063c8467d8dfa4d7e7eb2cfd "$materials" | sha256sum -c -
python3 "$here/capture.py" "$graph" "$out/Witness.swift"
cp "$here/Checks.swift.txt" "$out/Checks.swift"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -parse-as-library -swift-version 5 \
 "$force"/*.swift "$graph"/{TidalSportSession.swift,TidalGroundedImpact.swift,WorldTopology.swift,TidalSwitchyard.swift,TidalBiomeField.swift,TidalDistrictMesh.swift,TidalPreparedDistrict.swift,TidalWorldSurface.swift,TidalObstacleField.swift,AfterglowRoadSurface.swift,AfterglowRoadMeshPatch.swift} \
 "$contact" "$here"/{TidalStockGeometryWitness.swift,TidalSimultaneousContact.swift} "$out"/{Witness.swift,Checks.swift} -o "$out/check"
"$out/check" "$base" "$materials"
