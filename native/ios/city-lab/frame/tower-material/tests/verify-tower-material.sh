#!/usr/bin/env bash
set -euo pipefail
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
owner=$(dirname "$here")
mode=${1:-}
case "$mode" in ''|--negative-controls|--ios-sdk);; *) echo 'usage: verify-tower-material.sh [--negative-controls|--ios-sdk]' >&2; exit 2;; esac
if [[ "$mode" == --ios-sdk ]]; then
  command -v xcrun >/dev/null
  sdk=$(xcrun --sdk iphoneos --show-sdk-path)
  xcrun --sdk iphoneos swiftc -typecheck -sdk "$sdk" -target arm64-apple-ios18.0 "$owner/CityTowerStockMaterial.swift"
  echo 'CITY_TOWER_MATERIAL_IOS_SDK_TYPECHECK source-witness-only; no Metal or raster claim'
  exit
fi
[[ $(uname -s) == Linux ]] || { echo 'Named Linux/x64 host-raster + Mesa GLES witness required' >&2; exit 2; }
tmp=$(mktemp -d "${TMPDIR:-/tmp}/city-tower-material.XXXXXXXX")
trap 'rm -rf -- "$tmp"' EXIT
export XDG_CACHE_HOME=${XDG_CACHE_HOME:-"$tmp/cache"}
mkdir -p "$XDG_CACHE_HOME"
node "$owner/export-material.mjs" --check "$tmp"
python3 "$here/gles-stock-source.py" "$tmp"
# The production decode path uses CryptoKit. The Linux digest callback is
# enabled solely by this host-test flag, with sha256sum on temporary bytes.
compile() { swiftc -O -D HIGHWAY_TOWER_MATERIAL_HOST "$1" "$here/TowerMaterialHostChecks.swift" -o "$2"; }
compile "$owner/CityTowerStockMaterial.swift" "$tmp/check"
"$tmp/check" "$owner/TowerMaterialReceipt.json" "$tmp"
if [[ "$mode" == --negative-controls ]]; then
  # Two actual separately-compiled wrong scalar implementations must go red
  # on genuine independent source output, not merely assert a test flag.
  python3 - "$owner/CityTowerStockMaterial.swift" "$tmp" <<'PY'
from pathlib import Path
import sys
s=Path(sys.argv[1]).read_text();d=Path(sys.argv[2])
for name,old,new in [('shift-advert-slot','Float(v.kind)-12+(1-v.tile.y)','Float(v.kind)-11+(1-v.tile.y)'),('remove-source-eotf','x<=0.04045 ? x*0.0773993808:pow(x*0.9478672986+0.0521327014,2.4)','x')]:
    assert s.count(old)==1,name
    (d/(name+'.swift')).write_text(s.replace(old,new))
PY
  for pair in 'shift-advert-slot:source UV mismatch' 'remove-source-eotf:source color'; do
    name=${pair%%:*};expected=${pair#*:}
    compile "$tmp/$name.swift" "$tmp/$name"
    if "$tmp/$name" "$owner/TowerMaterialReceipt.json" "$tmp" >"$tmp/$name.log" 2>&1; then
      echo "FAIL: actual compiled mutant survived: $name" >&2; exit 1
    fi
    grep -F "FAIL: $expected" "$tmp/$name.log"
    echo "CITY_TOWER_MATERIAL_MUTANT_REJECTED $name"
  done
fi
