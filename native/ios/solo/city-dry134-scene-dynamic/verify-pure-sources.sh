#!/bin/bash
set -euo pipefail
D="$(cd "$(dirname "$0")"&&pwd)"
GRAPH="$1"; OVERLAY="$2"; EVIDENCE="$3"; PHYSICAL="$4"; OUT="$5"
mkdir -p "$OUT"
python3 - "$GRAPH/CityTileArchive.swift" "$OUT/PinnedCityArchiveDigest.swift" "$D/CityDry134DynamicSource.swift" "$D/PhysicalPreflight.swift" <<'PY'
import sys,hashlib
from pathlib import Path
b=Path(sys.argv[1]).read_bytes();assert hashlib.sha256(b).hexdigest()=='5fe59c5cfefe8cf8510c8e18d79e5a8ee3646659f4b1af1123000f4ed5b1c0d8';s=b.decode();a=s.index('enum CityArchiveDigest {');b=s.index('\n}',a)+2;Path(sys.argv[2]).write_text('import Foundation\n'+s[a:b]+'\n')
s=Path(sys.argv[3]).read_text();a=s.index('struct CityDry134PinePhysicalSeal');b=s.index('/// Private native source capability',a);assert s[a:b] in Path(sys.argv[4]).read_text()
PY
"${SWIFTC:-swiftc}" -O -parse-as-library "$D/PhysicalPreflight.swift" "$OVERLAY/CityDry134PineSource.swift" "$OUT/PinnedCityArchiveDigest.swift" -o "$OUT/physical-preflight"
"$OUT/physical-preflight" "$EVIDENCE" "$PHYSICAL"
"${SWIFTC:-swiftc}" -O -parse-as-library "$OVERLAY/CityDry134PineSource.swift" "$D/CityDry134PineMetalPayload.swift" "$D/PinePayloadChecks.swift" "$OUT/PinnedCityArchiveDigest.swift" -o "$OUT/payload-check"
"$OUT/payload-check" "$EVIDENCE"
