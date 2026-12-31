#!/usr/bin/env bash
# Exact City pacing owner from the existing product graph, not duplicated.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
pacing="$1"
python3 - "$pacing" "$here/../solo/city-frame-validation/CityResourceTrace.swift" "$here/../platform/stage/diagnostics/NativePracticeDiagnostics.swift" <<'PY'
import hashlib,sys
from pathlib import Path
assert [hashlib.sha256(Path(p).read_bytes()).hexdigest() for p in sys.argv[1:]]==[
"27c14e12d006a75063175cee99912174003c12e7da35b88b31c2944c2c074442",
"d85b38ee1552866263f34869507c6e82412ea140134f38d54179051d14bc5699",
"2f3e4c839167065c09ad307d5fb33b8a71e88ed7d20088dd2ee77dea6627416c"]
PY
tmp="$(mktemp -d)";trap 'rm -rf "$tmp"' EXIT
cp "$here/Checks.swift.txt" "$tmp/Checks.swift"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -swift-version 5 -parse-as-library "$pacing" "$here/../solo/city-frame-validation/CityResourceTrace.swift" "$here/../platform/stage/diagnostics/NativePracticeDiagnostics.swift" "$here/TidalPerformanceEvidence.swift" "$tmp/Checks.swift" -o "$tmp/perf"
"$tmp/perf"
