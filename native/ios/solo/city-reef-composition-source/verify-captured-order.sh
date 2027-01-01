#!/bin/bash
set -euo pipefail
# No product, no actual Stage physical replay, pure frozen source receipts.
D="$(cd "$(dirname "$0")"&&pwd)"
REPO="$1"; WHALE="$2"; OUT="$3"
S="$REPO/native/ios/solo"
B="$S/city-reef-sky-palm-parked-source/downstream-captures/actual-frames.json"
WALL="$S/city-reef-boundary-source/captures/boundary-native-frames.json"
SKY="$S/city-reef-sky-palm-parked-source/captures/states.json"
ORDER="$D/original-order-v2.json"
WRAITH="$S/city-reef-wraith-source/captures/wraith-native-frames.json"
WHALEN="$S/city-reef-whale-source/CityReefWhaleSource.swift"
python3 - "$B" "$WALL" "$SKY" "$ORDER" "$WHALE" "$WRAITH" "$WHALEN" <<'PY'
import sys,hashlib
from pathlib import Path
pins=["d8b524c9788a8a687212f88040977a1916a7eacde11131224106bf3acda0e332","8b5af4bced180dc004a789ca0e2239bae2741f3e9df19cf1a380a118fcd87fc3","0077ed59a00d36e4f59c0be7ec8b6a0c87ec68e42e1225c955147cf46d101071","83003cde3b4caa389e85994dcbb1243f9c98be0e736969c6aa269f071f06fe9c","352fe274449afa34211c050f57e71b7b6eceb4662c98936749dbe1d22efd7909","d392737a69fbe9193ddc067993abd7f5dcbc1e960c5efc4c0e3c1a1a80f12b93","4bdfb411e17a9ead7d023463236d56843d8764b5b991b0ec835c9938c3e3aaa1"]
assert len(sys.argv)==len(pins)+1
for path,h in zip(sys.argv[1:],pins):assert hashlib.sha256(Path(path).read_bytes()).hexdigest()==h,path
PY
mkdir -p "$OUT"
"${SWIFTC:-swiftc}" -O -parse-as-library "$D/CityReefSourceOrderPlan.swift" "$WHALEN" "$D/SourceOrderReceiptChecks.swift" -o "$OUT/check"
"$OUT/check" "$B" "$WALL" "$SKY" "$ORDER" "$WHALE" "$WRAITH"
