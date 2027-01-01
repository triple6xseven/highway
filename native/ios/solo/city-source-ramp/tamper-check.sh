#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")"&&pwd)";graph="$(cd "$1"&&pwd)"
out="$(mktemp -d)";trap 'rm -rf "$out"' EXIT
python3 - "$here/CitySourceRampData.generated.swift" "$out/CitySourceRampData.generated.swift" <<'PY'
from pathlib import Path
import sys
a,b=map(Path,sys.argv[1:]);s=a.read_text()
assert 'height:5.35,' in s
b.write_text(s.replace('height:5.35,','height:5.36,',1))
PY
cp "$here/tamper/main.swift.txt" "$out/main.swift"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -swift-version 5 \
  "$graph/CityTileArchive.swift" "$graph/CityFullHeightStore.swift" \
  "$here/CitySourceRampFloor.swift" "$out/CitySourceRampData.generated.swift" "$out/main.swift" -o "$out/corrupt"
"$out/corrupt"
