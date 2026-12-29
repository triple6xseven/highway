#!/bin/bash
set -euo pipefail
[[ $# == 3 ]] || { echo 'advanced-source.json, actual render source order.json, shared-pass Swift source' >&2;exit 2; }
here=$(cd "$(dirname "$0")"&&pwd);tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT;ulimit -c 0 || true
[[ $(sha256sum "$1"|cut -d' ' -f1) == af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e ]]
[[ $(sha256sum "$2"|cut -d' ' -f1) == 0b4873512a5bc9baea2b4ad70a3ee2b1d391c89b4ff122e352b511d566baacc1 ]]
p="$here/../CityX33TransparentOrder.swift"
# Shared-pass code path from the actual integration owner, not a local enum.
"${SWIFTC:-swiftc}" -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library -D HIGHWAY_X33_TRANSPARENT_ORDER_HOST_ONLY "$p" "$3" "$here/SourceOrderChecks.swift" -o "$tmp/check"
"$tmp/check" "$1" "$2"
python3 - "$p" "$tmp" <<'PY'
from pathlib import Path
import sys
s=Path(sys.argv[1]).read_text();d=Path(sys.argv[2]);mutants={'reverse':('order:g>o ? .glowThenOptics:.opticsThenGlow','order:g<o ? .glowThenOptics:.opticsThenGlow'),'subset':('optic=CityX33StockPlayerSource.opticalCenter','optic=SIMD3<Double>(0,0.9126139283180237,-0.24683833122253418)'), 'damagedRecompute':('let glow=CityX33StockPlayerSource.glowCenter','let glow=SIMD3<Double>(-0.01300048828125,-1968.770751953125,0.00048828125)'),'perspective':('let g=mul(clip,SIMD4(glow.x,glow.y,glow.z,1)).z','let q=mul(clip,SIMD4(glow.x,glow.y,glow.z,1));let g=q.z/q.w')}
for name,(a,b) in mutants.items():
 assert s.count(a)==1,name;(d/(name+'.swift')).write_text(s.replace(a,b,1))
PY
for mutant in reverse subset damagedRecompute perspective;do
 "${SWIFTC:-swiftc}" -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library -D HIGHWAY_X33_TRANSPARENT_ORDER_HOST_ONLY "$tmp/$mutant.swift" "$3" "$here/SourceOrderChecks.swift" -o "$tmp/check"
 if "$tmp/check" "$1" "$2" >"$tmp/$mutant.log" 2>&1;then echo "compiled mutant admitted $mutant" >&2;exit 1;fi
 grep -E 'actual dynamic order|actual Three clipZ mismatch|full original sphere' "$tmp/$mutant.log"|head -1
 echo "rejected compiled $mutant"
done
