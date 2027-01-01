#!/usr/bin/env bash
set -euo pipefail
lane="$(cd "$(dirname "$0")" && pwd)"
graph="$1"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
# Reuse the exact original ring/tail types, not duplicate definitions.
python3 -B - "$graph" "$work" <<'PY'
import sys,pathlib
a,b=map(pathlib.Path,sys.argv[1:])
s=(a/'CityX33PreviewDiagnostics.swift').read_text()
assert s.count('import Foundation')==2
(b/'OriginalRing.swift').write_text(s[:s.index('import Foundation',1)])
PY
cp "$lane/Checks.swift.txt" "$work/Checks.swift"
"${SWIFTC:-swiftc}" -O "$work/OriginalRing.swift" "$lane/CityCommandLatency.swift" "$work/Checks.swift" -o "$work/check"
"$work/check"
python3 -B "$lane/overlay.py" "$graph" "$work/graph"
"${SWIFTC:-swiftc}" -frontend -parse "$work/graph/CityAsterionProductController.swift"
