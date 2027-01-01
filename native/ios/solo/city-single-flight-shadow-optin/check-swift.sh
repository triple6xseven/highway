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
# A bare xcrun --find swiftc path does not carry SDKROOT on macOS.
# Use the actual macOS SDK driver context AND explicit SDK path.
if [ "$(uname -s)" = Darwin ]; then
 MACOS_SDK="$(xcrun --sdk macosx --show-sdk-path)"
 [ -d "$MACOS_SDK" ] && [[ "$MACOS_SDK" == *.sdk ]] || { echo "macOS SDK unavailable" >&2; exit 1; }
 SWIFT_VERSION=(xcrun --sdk macosx swiftc)
 SWIFT_COMPILE=(xcrun --sdk macosx swiftc -sdk "$MACOS_SDK")
else
 SWIFTC="${SWIFTC:-swiftc}"
 SWIFT_VERSION=("$SWIFTC")
 SWIFT_COMPILE=("$SWIFTC")
fi
# Text witnesses prevent accidental discovery by a product source scan.
for NAME in CityLateFrameShadow ShadowChecks; do
 if [ -f "$HERE/$NAME.swift.txt" ]; then
  cp "$HERE/$NAME.swift.txt" "host-check/$NAME.swift"
 else
  cp "$HERE/$NAME.swift" "host-check/$NAME.swift"
 fi
done
"${SWIFT_VERSION[@]}" --version
for OPT in -Onone -O; do
 "${SWIFT_COMPILE[@]}" -module-cache-path "$HERE/host-check/cache" -swift-version 5 -parse-as-library "$OPT" -D HIGHWAY_CITY_SINGLE_FLIGHT_SHADOW_HOST host-check/ExactTimingRing.swift host-check/CityLateFrameShadow.swift host-check/ShadowChecks.swift -o host-check/shadow-checks
 ./host-check/shadow-checks
done
