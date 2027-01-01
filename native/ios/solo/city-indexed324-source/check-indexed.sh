#!/usr/bin/env bash
# Exact selected134 source-only cache checks. No Stage renderer, product, or CI.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
graph=$(realpath "${1:?exact frozen 134 source graph}"); root=$(realpath "${2:?actual frozen 134 resource siblings}"); source=$(realpath "${3:?exact full collision-source.json}"); work=${4:?new workspace-backed output}
[[ ! -e "$work" ]]; mkdir -p "$work/tmp" "$work/test-output"; work=$(realpath "$work"); export TMPDIR="$work/tmp"
python3 "$here/export-index.py" "$root/CityHeliosPhysicalAssetsX44/terrain-observed-134.json" "$source" "$root/CityFullHeightStoreV1/height.bin" "$root/CityFullCollisionStoreV1/collision.bin" "$work/assets"
python3 "$here/overlay-index.py" "$graph" "$work/graph"
python3 - "$graph" "$here" <<'PY'
import sys,hashlib
from pathlib import Path
g,h=map(Path,sys.argv[1:]);s=(g/'CityFacadeDynamic.swift').read_bytes()
assert hashlib.sha256(s).hexdigest()=='b6555b079236e0f21edd4d6e9cbb862310fcddcb14b67cf30c645acbef9fb9c6'
s=s.decode();i=s.index('enum CityFacadeDynamicError');j=s.index('\n',i);a=s.index('    struct Shade {');b=s.index('    struct Tag:',a)
expected='import Foundation\n// Exact used shelter registry and error declaration; no visual host authority.\n'+s[i:j]+'\nenum CityFacadeDynamic {\n'+s[a:b]+'}\n'
assert (h/'CityShelterSourceProjection.swift').read_text()==expected
assert hashlib.sha256((h/'ArchiveReceiptProjection.swift').read_bytes()).hexdigest()=='09f510238da4b5f2f4bc08b2c15d57a804d2809868ce504250d44f269065b3ba'
PY
"$here/compile-check.sh" "$graph" "$work"
"$work/check" "$root" "$work/assets" "$source" "$work/test-output"
