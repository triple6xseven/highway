#!/usr/bin/env bash
set -euo pipefail
d="$(cd "$(dirname "$0")"&&pwd)"
g="$1"; work="$2"
mkdir "$work"
python3 - "$g/CityTileArchive.swift" "$work/Digest.swift" <<'PY'
from pathlib import Path
import sys
a,b=map(Path,sys.argv[1:]);s=a.read_text()
assert s.rstrip().endswith("}") and s.count("enum CityArchiveDigest {")==1
b.write_text("import Foundation\n"+s[s.index("enum CityArchiveDigest {"):])
PY
cp "$d/AssetChecks.swift.txt" "$work/main.swift"
"${SWIFTC:-swiftc}" -O -whole-module-optimization "$d/CityReefWhaleSource.swift" "$d/CityReefWhaleAsset.swift" "$work/Digest.swift" "$work/main.swift" -o "$work/check"
"$work/check" "$d/whale-asset.generated.json"
