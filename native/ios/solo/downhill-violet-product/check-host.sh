#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);stage=$(realpath "$1");drive=$(realpath "$2");pb=$(realpath "$3");out=$4;diag=$(realpath "${5:-$here/../city-tidal-drawable-diagnostics}")
[[ ! -e "$out" ]];mkdir -p "$out";out=$(realpath "$out")
python3 - "$stage" "$here/GRAPH.json" <<'PY'
import json,pathlib,hashlib,sys
p=pathlib.Path(sys.argv[1]);g=json.load(open(sys.argv[2]));r={q.name:hashlib.sha256(q.read_bytes()).hexdigest()for q in p.glob('*.swift')};assert len(r)==451 and hashlib.sha256((json.dumps(r,sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()==g['candidate']
PY
bash "$here/../downhill-violet-stage/check-stage.sh" "$stage" "$drive" "$out/stage"
bash "$here/../downhill-violet-stage/check-touch.sh" "$stage" "$drive" "$out/touch"
bash "$here/../downhill-violet-stage/check-pb.sh" "$stage" "$pb" "$out/pb"
# The shared attachment policy, typed ledger, bounded refusal evidence,
# actual raw JSON semantics, and absence of physics authority from diagnostics.
"${SWIFTC:-swiftc}" -O -parse-as-library -module-cache-path "$out/cache" "$stage/CityStageAdvancedMetalResources.swift" "$stage/CityRenderFailureEvidence.swift" "$stage/TidalLiveDiagnostics.swift" "$diag/DiagnosticsChecks.swift" -o "$out/diag"
"$out/diag" | tee "$out/DIAGNOSTICS.txt"
"${SWIFTC:-swiftc}" -O -parse-as-library -module-cache-path "$out/cache" "$stage/CityRenderFailureEvidence.swift" "$here/ReceiverCompatibility.swift" -o "$out/receiver"
"$out/receiver" "$out/synthetic-receiver.json"
node "$here/check-receiver.mjs" "$here/../native-ride-log/receiver/worker.mjs" "$out/synthetic-receiver.json" | tee "$out/RECEIVER.txt"
python3 - "$out" "$here/GRAPH.json" <<'PY'
import json,pathlib,hashlib,sys
p=pathlib.Path(sys.argv[1]);g=json.load(open(sys.argv[2]));H=lambda b:hashlib.sha256(b).hexdigest()
raw={n:(p/n).read_bytes() for n in ('stage/host-results.txt','touch/host-results.txt','pb/host-results.txt','DIAGNOSTICS.txt','RECEIVER.txt')}
assert b'VIOLET_TYPED_STAGE_FULL_DRIVE_PASS ticks=12847' in raw['stage/host-results.txt'] and b'VIOLET_PRIOR_FOUR_TYPED_OWNERS_PASS 480' in raw['stage/host-results.txt']
assert b'VIOLET_REAL_TOUCH_HOST_PASS 12866' in raw['touch/host-results.txt']
assert b'ACTUAL_NATIVE_PRACTICE_PB_PASS 4 clean 12404 103341 0' in raw['pb/host-results.txt'] and b'ACTUAL_NATIVE_PRACTICE_PB_PASS 4 drift 12697 105778 2802' in raw['pb/host-results.txt'] and b'PRACTICE_PB_ORIGINAL_PARITY_PASS 7' in raw['pb/host-results.txt']
assert all(n in raw['DIAGNOSTICS.txt'] for n in (b'CITY_DRAWABLE_POLICY_CONTRACT_PASS',b'CITY_RENDER_FAILURE_LEDGER_PASS',b'TIDAL_REFUSAL_DIAGNOSTICS_PASS'))
assert b'CITY_EXISTING_RECEIVER_LOCAL_CLASSIFIER_PASS' in raw['RECEIVER.txt']
r={'sourceGraph':g['candidate'],'violetStage':True,'allSevenPB':True,'digitalTouch':True,'diagnosticsHost':True,'receiverCompatibility':True,'physicalIPhone':False,'rawHashes':{n:H(b)for n,b in raw.items()}}
(p/'HOST-RECEIPT.json').write_text(json.dumps(r,sort_keys=True,separators=(',',':'))+'\n')
PY
