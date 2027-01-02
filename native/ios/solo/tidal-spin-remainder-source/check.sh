#!/usr/bin/env bash
# AUTHENTICATED_LIVE341_GRAPH EXACT_PROJECTED_FORCE_GRAPH AIRBORNE_PROOF_DIR SIMULTANEOUS_PROOF_DIR EARLY_SUPPORT_PROOF_DIR PARTIAL_SUPPORT_PROOF_DIR CONTINUATION_PROOF_DIR STOCK_BASE_JSON STOCK_MATERIAL_JSON
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);graph=$(realpath "$1");force=$(realpath "$2");air=$(realpath "$3");multi=$(realpath "$4");early=$(realpath "$5");partial=$(realpath "$6");continuation=$(realpath "$7");base=$(realpath "$8");materials=$(realpath "$9")
out=$(mktemp -d);trap 'rm -rf "$out"' EXIT
python3 - "$graph" "$force" <<'PY'
import sys,hashlib,json
from pathlib import Path
pins=[(451,'93fdc7529d72c942fdd3abca3ec6173c7e9df73b44dcdd6f7196f659762b1e1d'),(25,'25673165bf9f12338c4a30124b684a9d47816c8634775e90951f37e796e7275d')] if len(list(Path(sys.argv[1]).iterdir()))==451 else [(341,'864ecd2c872fe157ab8e2374daa177cb077856e0bdbc24535bbe6b07f5dcc133'),(25,'754c1ecfbc185d388c266d90940103deeb612551c592b1f625a926f93751fbc0')]
for p,(count,want) in zip(map(Path,sys.argv[1:]),pins):
 files={n.name:hashlib.sha256(n.read_bytes()).hexdigest() for n in p.iterdir()};assert len(files)==count and hashlib.sha256((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()==want,p
print('TIDAL_REMAINDER_INPUTS',pins[0][0],pins[0][1],pins[1][0],pins[1][1])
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
if [[ $(find "$graph" -maxdepth 1 -name "*.swift" | wc -l) -eq 451 ]]; then
 python3 "$here/capture-build66.py" "$early" "$graph" "$out/Witness.swift" "$out/TidalWorldSurface.swift"
else
 python3 "$early/capture.py" "$graph" "$out/Witness.swift"
 python3 "$early/surface-overlay.py" "$graph" "$out/TidalWorldSurface.swift"
fi
spin="$here/../tidal-spin-contact-source"
printf '%s  %s\n' \
 048537d1ba80f9e1e3eb2d2fd0db7082e8b94fb04205f034e1d3d95e5b4c0b03 "$spin/TidalSpinAwareRoute.swift.txt" \
 ef598541ce2d611d160bf4b313ec4453f24de0094ec754d539325b7cb91c3415 "$spin/TidalSpinContactCore.swift" \
 d5a70eea5c27bbc3ce94265de26097e83a32aafceb9f2ae3b46857023ed37f44 "$spin/Checks.swift.txt" | sha256sum -c -
python3 "$here/extend-check.py" "$spin/Checks.swift.txt" "$out/Checks.swift"
cat "$partial/TidalPartialWheelSupport.swift" "$continuation/TidalPartialContinuation.swift.txt" "$spin/TidalSpinAwareRoute.swift.txt" "$here/TidalSpinRemainder.swift.txt" > "$out/Combined.swift"
"${SWIFTC:-swiftc}" -O -module-cache-path "$out/cache" -whole-module-optimization -parse-as-library -swift-version 5 \
 "$force"/*.swift "$graph"/{TidalSportSession.swift,TidalGroundedImpact.swift,WorldTopology.swift,TidalSwitchyard.swift,TidalBiomeField.swift,TidalDistrictMesh.swift,TidalPreparedDistrict.swift,TidalObstacleField.swift,AfterglowRoadSurface.swift,AfterglowRoadMeshPatch.swift} \
 "$air"/{TidalAirborneBoxContact.swift,TidalPostImpactRigidCandidate.swift} "$multi"/{TidalSimultaneousContact.swift,TidalStockGeometryWitness.swift} "$early"/{TidalTyrePlaneSweep.swift,TidalFiniteSupportGJK.swift} "$out"/{TidalWorldSurface.swift,Witness.swift,Checks.swift} "$out/Combined.swift" "$spin/TidalSpinContactCore.swift" -o "$out/check"
"$out/check" "$base" "$materials"
