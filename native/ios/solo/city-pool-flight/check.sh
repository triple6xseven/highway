#!/usr/bin/env bash
# SWIFTC=<Swift 6 compiler> check.sh BUILD51_GRAPH BUILD51_IPA PINNED_OWNER_REPO TIDAL_AIR_GRAPH
set -euo pipefail
root="$(cd "$(dirname "$0")" && pwd)"
graph="$(cd "${1:?Build51 graph}" && pwd)"; ipa="$(realpath "${2:?Build51 IPA}")"; owner="$(cd "${3:?Pinned repository}" && pwd)"; air="$(cd "${4:?Projected Tidal source graph}" && pwd)"
work="$(mktemp -d "${TMPDIR:-/tmp}/city-pool-flight.XXXXXXXX")"; trap 'rm -rf -- "$work"' EXIT
testsrc="$root/FlightProbe.swift.txt"; [[ -f "$testsrc" ]] || testsrc="$root/FlightProbe.swift"
cp "$testsrc" "$work/FlightProbe.swift"
cp "$root/"{manifest-assets.txt,wall-pool-portal.patch,source-witness.json,make-candidate.py,BridgeExtension.swift.txt,compile.sh,replay.mjs,validate-evidence.py} "$work/"
(
cd "$work"
python3 - "$ipa" "$graph" "$air" <<'PY'
import sys,zipfile,pathlib,hashlib,json
ipa,graph,air=sys.argv[1:];z=zipfile.ZipFile(ipa)
for line in pathlib.Path('manifest-assets.txt').read_text().splitlines():
 expected,rel=line.split(maxsplit=1);p=pathlib.Path(rel);p.parent.mkdir(parents=True,exist_ok=True)
 p.write_bytes(z.read('Payload/HighwayNative.app/'+str(pathlib.Path(*p.parts[1:]))))
 assert hashlib.sha256(p.read_bytes()).hexdigest()==expected,rel
for name,sha in json.loads(pathlib.Path('source-witness.json').read_text()).items():
 p=pathlib.Path(air if name.startswith('Tidal') else graph)/name
 assert hashlib.sha256(p.read_bytes()).hexdigest()==sha,name
PY
python3 make-candidate.py "$graph" candidate
cp "$graph/CityGroundedWallResponse.swift" candidate/; patch candidate/CityGroundedWallResponse.swift < wall-pool-portal.patch
cp "$air/"{TidalAirControls,TidalFlightTyres,TidalSignedMotion}.swift candidate/
[[ $(git -C "$owner" rev-parse 9c9b6057e748332cb172de3b7a96a4158debb9c6:src) == b6ee798ba74c022ec92094864d083bbe56fb7cd1 ]]
mkdir -p original-js active-tape baseline-tape
git -C "$owner" archive 9c9b6057e748332cb172de3b7a96a4158debb9c6 src | tar -xf - -C original-js
printf '{"type":"module"}\n' > original-js/package.json
bash compile.sh "$graph"
POOL_FLIGHT_OFF=1 ./probe assets baseline-tape | tee baseline.log
./probe assets active-tape | tee active.log
python3 validate-evidence.py baseline.log active.log active-tape
node replay.mjs baseline-tape original-js
node replay.mjs active-tape original-js
)
