#!/usr/bin/env bash
# SWIFTC=<Swift 6 compiler> check.sh BUILD51_GRAPH IPA PINNED_REPO TIDAL_AIR_GRAPH NODE_MODULES POOL_FLIGHT_FIXTURE
# Donor archive is read-only. Source scene qualified on host; no GPU or phone.
set -euo pipefail
root="$(cd "$(dirname "$0")" && pwd)"
graph="$(cd "${1:?Build51 graph}" && pwd)"; ipa="$(realpath "${2:?Build51 IPA}")"; owner="$(cd "${3:?Pinned repository}" && pwd)"
air="$(cd "${4:?Projected Tidal source graph}" && pwd)"; modules="$(cd "${5:?node_modules with Three r187}" && pwd)"; physics="$(cd "${6:?Pool-flight fixture directory}" && pwd)"
work="$(mktemp -d "${TMPDIR:-/tmp}/city-pool-visual.XXXXXXXX")"; trap 'rm -rf -- "$work"' EXIT
testsrc="$root/VisualProbe.swift.txt"; [[ -f "$testsrc" ]] || testsrc="$root/VisualProbe.swift"
cp "$testsrc" "$work/VisualProbe.swift"
# The generated Swift asset may be a .swift.txt in a host-fixture folder;
# preserve the file as actual .swift only in isolated scratch.
support="$root/CityPoolVisualSupport.swift.txt"; [[ -f "$support" ]] || support="$root/CityPoolVisualSupport.swift"
cp "$support" "$work/CityPoolVisualSupport.swift"
cp "$root/"{PoolVisualMath.swift.txt,make-visual-candidate.py,compile.sh,source-witness.json,geometry.mjs,verify-hull.mjs,replay-visual.mjs} "$work/"
(
cd "$work"
mkdir -p physics-fixture original active-tape
cp "$physics/"{make-candidate.py,BridgeExtension.swift.txt,wall-pool-portal.patch,manifest-assets.txt} physics-fixture/
python3 - "$ipa" "$graph" <<'PY'
import sys,pathlib,zipfile,hashlib,json
ipa,graph=sys.argv[1:];z=zipfile.ZipFile(ipa)
for line in pathlib.Path('physics-fixture/manifest-assets.txt').read_text().splitlines():
 expected,rel=line.split(maxsplit=1);p=pathlib.Path(rel);p.parent.mkdir(parents=True,exist_ok=True)
 p.write_bytes(z.read('Payload/HighwayNative.app/'+str(pathlib.Path(*p.parts[1:]))))
 assert hashlib.sha256(p.read_bytes()).hexdigest()==expected,rel
for stock in ['ZxcMobile.json','ZxcMobile.materials.json']:
 pathlib.Path(stock).write_bytes(z.read('Payload/HighwayNative.app/'+stock))
for name in z.namelist():
 if name.endswith('/'):continue
 k=name.removeprefix('Payload/HighwayNative.app/')
 if k=='CityAdvancedChaseObstacles.json' or k.startswith('CityComposedVisualAssetsV1/'):
  p=pathlib.Path('assets')/k;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(z.read(name))
for name,sha in json.loads(pathlib.Path('source-witness.json').read_text())['base'].items():
 p=pathlib.Path(graph)/name;assert hashlib.sha256(p.read_bytes()).hexdigest()==sha,name
PY
python3 physics-fixture/make-candidate.py "$graph" candidate
cp "$graph/CityGroundedWallResponse.swift" candidate/; patch candidate/CityGroundedWallResponse.swift < physics-fixture/wall-pool-portal.patch
cp "$air/"{TidalAirControls,TidalFlightTyres,TidalSignedMotion}.swift candidate/
python3 - <<'PY'
import hashlib,pathlib,json
for name,sha in json.loads(pathlib.Path('source-witness.json').read_text())['physical'].items():
 p=pathlib.Path('candidate')/name;assert hashlib.sha256(p.read_bytes()).hexdigest()==sha,name
PY
[[ $(git -C "$owner" rev-parse 9c9b6057e748332cb172de3b7a96a4158debb9c6:src) == b6ee798ba74c022ec92094864d083bbe56fb7cd1 ]]
git -C "$owner" archive 9c9b6057e748332cb172de3b7a96a4158debb9c6 src package.json | tar -xf - -C original
ln -s "$modules" original/node_modules
node geometry.mjs
node verify-hull.mjs
python3 make-visual-candidate.py "$graph" visual
bash compile.sh "$graph" "$work/candidate"
# Syntax of the actual Stage and material changes; SDK/full graph are
# separate gates. The direct host fixture executes actual accepted pose,
# camera and the same stock material construction helper as Stage.
"${SWIFTC:-swiftc}" -frontend -parse -D HIGHWAY_CITY_POOL_FLIGHT_VISUAL_CANDIDATE -D HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW visual/CityPracticeStage.swift visual/CityStockTerrainContract.swift
./probe assets assets active-tape | tee visual.log
node replay-visual.mjs active-tape
)
