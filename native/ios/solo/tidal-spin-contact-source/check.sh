#!/usr/bin/env bash
# EXACT_SELECTED48_GRAPH EXACT_PROJECTED_FORCE_GRAPH AIRBORNE_PROOF_DIR SIMULTANEOUS_PROOF_DIR EARLY_SUPPORT_PROOF_DIR PARTIAL_SUPPORT_PROOF_DIR CONTINUATION_PROOF_DIR STOCK_BASE_JSON STOCK_MATERIAL_JSON
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);graph=$(realpath "$1");force=$(realpath "$2");air=$(realpath "$3");multi=$(realpath "$4");early=$(realpath "$5");partial=$(realpath "$6");continuation=$(realpath "$7");base=$(realpath "$8");materials=$(realpath "$9")
out=$(mktemp -d);trap 'rm -rf "$out"' EXIT
python3 - "$graph" "$force" <<'PY'
import sys,hashlib,json
from pathlib import Path
pins=[(344,'04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f'),(25,'754c1ecfbc185d388c266d90940103deeb612551c592b1f625a926f93751fbc0')]
for p,(count,want) in zip(map(Path,sys.argv[1:]),pins):
 files={n.name:hashlib.sha256(n.read_bytes()).hexdigest() for n in p.iterdir()};assert len(files)==count and hashlib.sha256((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()==want,p
PY
printf '%s  %s\n' \
 fea4ffb961e1d34d63f6b27605bb9bf5c3b168eb9a4673211ca1c621f49fa3a8 "$air/TidalAirborneBoxContact.swift" \
 9a4d77db4e9452820b59a87ccd7b4feb2dc5dbb1c2c1fc8d13a1f9425866f982 "$air/TidalPostImpactRigidCandidate.swift" \
 1940c8ac5b01831518b890aef17f3c62336f3bd8b2882df260ab092019e396b3 "$multi/TidalSimultaneousContact.swift" \
 a72908b95a405fc7f1473b363751e2097f4fc0043afab4de7070998988bd8747 "$multi/TidalStockGeometryWitness.swift" \
 1ef3dde87e4a6cc7493d95a881de660e947587e5af748d1e54cff16d321997af "$early/TidalTyrePlaneSweep.swift" \
 84b3db2794a9895596c52a75a8179a89a69c01de5d8e879fc5ab8cec2abb7119 "$early/TidalFiniteSupportGJK.swift" \
 ff71ac65748d905f1eaceeac750a9102572d618056114d750b31a62ccdce2068 "$early/capture.py" \
 d4a20fb54009561554f77072a4bbc219ddffdbd687c3f04b2fcc0a4679b0efca "$early/surface-overlay.py" \
 218b08c99c7ab64e2856572c51de3e956adc276c6094552e120f37fb1f418885 "$partial/TidalPartialWheelSupport.swift" \
 9de17729d39e5059fe8d71476f1e8272f6932074386060a03a6174bf37ba3a9e "$continuation/TidalPartialContinuation.swift.txt" \
 3f818304af4fea4e524cf86d69e5c8757aaf7b44bcffe33037891f7c2cc46dca "$base" \
 26f39f7fe56b844365c1a4d0de5b8350d04a5f13063c8467d8dfa4d7e7eb2cfd "$materials" | sha256sum -c -
python3 "$early/capture.py" "$graph" "$out/Witness.swift"
python3 "$early/surface-overlay.py" "$graph" "$out/TidalWorldSurface.swift"
cp "$here/Checks.swift.txt" "$out/Checks.swift"
cat "$partial/TidalPartialWheelSupport.swift" "$continuation/TidalPartialContinuation.swift.txt" "$here/TidalSpinAwareRoute.swift.txt" > "$out/Combined.swift"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -parse-as-library -swift-version 5 \
 "$force"/*.swift "$graph"/{TidalSportSession.swift,TidalGroundedImpact.swift,WorldTopology.swift,TidalSwitchyard.swift,TidalBiomeField.swift,TidalDistrictMesh.swift,TidalPreparedDistrict.swift,TidalObstacleField.swift,AfterglowRoadSurface.swift,AfterglowRoadMeshPatch.swift} \
 "$air"/{TidalAirborneBoxContact.swift,TidalPostImpactRigidCandidate.swift} "$multi"/{TidalSimultaneousContact.swift,TidalStockGeometryWitness.swift} "$early"/{TidalTyrePlaneSweep.swift,TidalFiniteSupportGJK.swift} "$out"/{TidalWorldSurface.swift,Witness.swift,Checks.swift} "$out/Combined.swift" "$here/TidalSpinContactCore.swift" -o "$out/check"
"$out/check" "$base" "$materials"
