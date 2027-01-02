#!/usr/bin/env bash
# Reconstruct unchanged, qualified Build68 graph, then only add Orchard.
set -euo pipefail
lane=native/ios/solo/downhill-orchard-product
bash native/ios/solo/downhill-violet-product/prepare-runner.sh
python3 -B native/ios/solo/downhill-mountain-trials-source/prepare.py "$RUNNER_TEMP/combined-selected" "$RUNNER_TEMP/trials-selected"
python3 -B native/ios/solo/downhill-attack-ghost-source/prepare.py "$RUNNER_TEMP/trials-selected" "$RUNNER_TEMP/ghost-selected"
city=bdde21d4da470a2a85665c9dfdc05dead148919e
git fetch --depth 1 --no-tags origin "$city";mkdir "$RUNNER_TEMP/city-x-source"
git archive "$city" native/ios/solo/city-x-1166 | tar -xf - -C "$RUNNER_TEMP/city-x-source"
citylane="$RUNNER_TEMP/city-x-source/native/ios/solo/city-x-1166"
echo "c391a43ebe6cacf4781e28c3e43357f94e70d80ad0d679b019cb540a6b2f7c3e  $citylane/qualify.py" | shasum -a 256 -c
python3 -B "$citylane/qualify.py" prepare "$RUNNER_TEMP/combined-selected" "$RUNNER_TEMP/city-x-selected"
python3 -B native/ios/solo/downhill-attack-ghost-product/prepare.py "$RUNNER_TEMP/ghost-selected" "$RUNNER_TEMP/city-x-selected" "$RUNNER_TEMP/ghost-city-selected" | tee "$RUNNER_TEMP/ghost-city-graph.json"
cmp "$RUNNER_TEMP/ghost-city-graph.json" native/ios/solo/downhill-attack-ghost-product/GRAPH.json
python3 -B "$lane/prepare.py" "$RUNNER_TEMP/ghost-city-selected" "$RUNNER_TEMP/orchard-fixtures" native/ios/solo/downhill-orchard-source "$RUNNER_TEMP/orchard-selected" | tee "$RUNNER_TEMP/orchard-selected-log.txt"
python3 -B - "$RUNNER_TEMP/ghost-city-selected" "$RUNNER_TEMP/orchard-selected" "$lane/GRAPH.json" <<'PY'
import sys,pathlib,hashlib,json
base,candidate,plan=map(pathlib.Path,sys.argv[1:]);H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode();r={x.name:H(x.read_bytes()) for x in candidate.glob('*.swift')};b={x.name:H(x.read_bytes())for x in base.glob('*.swift')};assert len(r)==len(list(candidate.iterdir()))==460 and len(b)==len(list(base.iterdir()))==453
assert {'base':H(C(b)),'candidate':H(C(r)),'leaves':len(r),'changed':{n:h for n,h in r.items()if b.get(n)!=h}}==json.loads(plan.read_bytes())
print('BUILD69_COMPLETE_SELECTED_GRAPH_PASS',H(C(r)))
PY
