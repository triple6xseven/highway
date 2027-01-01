#!/bin/bash
set -euo pipefail
D="$(cd "$(dirname "$0")"&&pwd)"
GRAPH="$1"; EVIDENCE="$2"; OUT="$3"
mkdir -p "$OUT"
python3 - "$GRAPH/CityTileArchive.swift" "$OUT/PinnedCityArchiveDigest.swift" <<'PY'
import sys,hashlib
from pathlib import Path
b=Path(sys.argv[1]).read_bytes();assert hashlib.sha256(b).hexdigest()=='5fe59c5cfefe8cf8510c8e18d79e5a8ee3646659f4b1af1123000f4ed5b1c0d8';s=b.decode();a=s.index('enum CityArchiveDigest {');b=s.index('\n}',a)+2;Path(sys.argv[2]).write_text('import Foundation\n'+s[a:b]+'\n')
PY
"${SWIFTC:-swiftc}" -O -parse-as-library "$D/CityDry134PineSource.swift" "$D/PineSourceChecks.swift" "$OUT/PinnedCityArchiveDigest.swift" -o "$OUT/pine-check"
"$OUT/pine-check" "$EVIDENCE"
