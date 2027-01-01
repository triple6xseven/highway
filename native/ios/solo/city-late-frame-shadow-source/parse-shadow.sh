#!/usr/bin/env bash
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
GRAPH="${1:?private generated 346 source graph path}"
SWIFTC="${SWIFTC:-swiftc}"
cd "$HERE"
mkdir -p host-check
python3 - "$GRAPH" <<'PY'
import hashlib,json,sys
from pathlib import Path
graph=Path(sys.argv[1]);files={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in graph.iterdir()}
assert len(files)==346
assert hashlib.sha256((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()=='eabb41a1fe13bc2b06b5ad12046e7f237280fa3f065d7408605fb75cc482ad0c'
src=(graph/'CityAsterionProductController.swift').read_text().splitlines(keepends=True)
assert src[0].startswith('#if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW') and src[-1].strip()=='#endif'
# Syntax-only witness: lexical parse of the body that Linux canImport(UIKit)
# otherwise excludes. Not an SDK import/typecheck or a product source.
Path('host-check/ControllerSyntax.swift').write_text(''.join(src[1:-1]))
PY
"$SWIFTC" -frontend -parse -module-cache-path host-check/cache -D HIGHWAY_CITY_EXPANDED_RELICS host-check/ControllerSyntax.swift
echo CONTROLLER_BODY_LEXICAL_FLAG_OFF_PASS
"$SWIFTC" -frontend -parse -module-cache-path host-check/cache -D HIGHWAY_CITY_EXPANDED_RELICS -D HIGHWAY_CITY_SINGLE_FLIGHT_SHADOW host-check/ControllerSyntax.swift "$GRAPH/CityLateFrameShadow.swift"
echo CONTROLLER_BODY_LEXICAL_FLAG_ON_PASS
"$SWIFTC" -frontend -parse -module-cache-path host-check/cache -D HIGHWAY_CITY_SINGLE_FLIGHT_SHADOW "$GRAPH"/*.swift
echo GRAPH_346_LEXICAL_PARSE_PASS
