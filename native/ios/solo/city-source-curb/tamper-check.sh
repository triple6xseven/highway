#!/usr/bin/env bash
# Compile one deliberately corrupt table (unchanged SHA pin) against actual archive.
set -euo pipefail
here="$(cd "$(dirname "$0")"&&pwd)"
graph="$(cd "$1"&&pwd)"
out="$(mktemp -d)";trap 'rm -rf "$out"' EXIT
python3 - "$here/CitySourceCurbData.generated.swift" "$out/CitySourceCurbData.generated.swift" <<'PY'
from pathlib import Path
import sys
a,b=map(Path,sys.argv[1:])
s=a.read_text()
needle='        1,1,1,1,3,'
assert needle in s
b.write_text(s.replace(needle,'        0,1,1,1,3,',1))
PY
cp "$here/tamper/main.swift" "$out/main.swift"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -swift-version 5 \
  "$graph/CityTileArchive.swift" "$graph/CityFullHeightStore.swift" \
  "$here/CitySourceCurb.swift" "$out/CitySourceCurbData.generated.swift" "$out/main.swift" -o "$out/check"
"$out/check"
