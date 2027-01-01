#!/usr/bin/env bash
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
BASE="${1:?selected58-r2 directory}"
cd "$HERE"
mkdir -p "$HERE/host-check"
python3 overlay.py "$BASE/CityAsterionProductController.swift" "$HERE/host-check/Controller.shadow.swift.txt"
# Extract exact existing fixed ring/percentile helpers, not replacements.
python3 - "$BASE/CityX33PreviewDiagnostics.swift" <<'PY'
import hashlib,sys
from pathlib import Path
b=Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(b).hexdigest()=="e0aaf917e9a7a0702c32350f4476b504ba83ffcdf55bb482167e9109259feb61"
s=b.decode();a=s.index("/// Nearest-rank percentile");z=s.index("\nimport Foundation",a)
Path("host-check/ExactTimingRing.swift").write_text("import Foundation\n"+s[a:z]+"\n")
PY
SWIFTC="${SWIFTC:-swiftc}"
# Text witnesses prevent accidental discovery by a product source scan.
for NAME in CityLateFrameShadow ShadowChecks; do
 if [ -f "$HERE/$NAME.swift.txt" ]; then
  cp "$HERE/$NAME.swift.txt" "host-check/$NAME.swift"
 else
  cp "$HERE/$NAME.swift" "host-check/$NAME.swift"
 fi
done
"$SWIFTC" --version
for OPT in -Onone -O; do
 "$SWIFTC" -module-cache-path "$HERE/host-check/cache" -swift-version 5 -parse-as-library "$OPT" -D HIGHWAY_CITY_SINGLE_FLIGHT_SHADOW_HOST host-check/ExactTimingRing.swift host-check/CityLateFrameShadow.swift host-check/ShadowChecks.swift -o host-check/shadow-checks
 ./host-check/shadow-checks
done
