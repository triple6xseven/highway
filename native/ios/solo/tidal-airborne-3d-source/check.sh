#!/usr/bin/env bash
# EXACT_SELECTED48_GRAPH EXACT_PROJECTED_FORCE_GRAPH
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);graph=$(realpath "$1");force=$(realpath "$2");out=$(mktemp -d);trap 'rm -rf "$out"' EXIT
python3 - "$graph" "$force" <<'PY'
import sys,hashlib,json
from pathlib import Path
pins=[(344,'04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f'),(25,'754c1ecfbc185d388c266d90940103deeb612551c592b1f625a926f93751fbc0')]
for p,(count,want) in zip(map(Path,sys.argv[1:]),pins):
 files={n.name:hashlib.sha256(n.read_bytes()).hexdigest() for n in p.iterdir()};assert len(files)==count and hashlib.sha256((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()==want,p
PY
python3 "$here/qualify.py" "$graph" "$out/Witness.swift"
# One exact optimized graph compile, both independent checks executed. No
# old dependencies or app targets changed; witness is scratch capture only.
python3 - "$here/Checks.swift.txt" "$here/RigidChecks.swift.txt" "$out" <<'PY'
from pathlib import Path
import sys
a,b,o=map(Path,sys.argv[1:]);s=a.read_text().replace('@main @MainActor enum Check','@MainActor enum Check');assert s.count('static func main()throws')==1;s=s.replace('static func main()throws','static func run()throws');(o/'Checks.swift').write_text(s)
s=b.read_text().replace(' static func main()throws {',' static func main()throws {\n    try Check.run()');(o/'RigidChecks.swift').write_text(s)
PY
"${SWIFTC:-swiftc}" -O -whole-module-optimization -parse-as-library -swift-version 5 \
 "$force"/*.swift "$graph"/{TidalSportSession.swift,TidalGroundedImpact.swift,WorldTopology.swift,TidalSwitchyard.swift,TidalBiomeField.swift,TidalDistrictMesh.swift,TidalPreparedDistrict.swift,TidalWorldSurface.swift,TidalObstacleField.swift,AfterglowRoadSurface.swift,AfterglowRoadMeshPatch.swift} \
 "$here"/{TidalAirborneBoxContact.swift,TidalPostImpactRigidCandidate.swift} "$out"/{Witness.swift,Checks.swift,RigidChecks.swift} -o "$out/check"
"$out/check"
