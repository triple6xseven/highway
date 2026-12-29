#!/usr/bin/env bash
set -euo pipefail
q=$(cd "$(dirname "$0")"&&pwd);world=$(dirname "$q");lab=$(dirname "$world")
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT
swift=${SWIFTC:-swiftc}
data="$world/helios-expansion-data-x36"
node "$data/export.mjs" --check
node "$data/check.mjs"
python3 "$q/make-helios-archive-overlay.py" "$tmp/archive.swift"
python3 "$q/make-helios-archive-overlay.py" "$tmp/repeat.swift"
cmp "$tmp/archive.swift" "$tmp/repeat.swift"
# The existing independently sealed old six remains the exact original
# resource used by the X34 app. Do not regenerate through missing files.
a="$lab/package/advanced-preview-x33"
python3 "$a/stage_preview_assets.py" extract "$a/Highway-X33-PreviewAssets.tar.gz" "$tmp/GeneratedPreviewAssets"
old4="$world/fixtures/HeliosOrbitalTiles.json"
old6="$tmp/GeneratedPreviewAssets/CityPracticeAdvancedAssetsV1/terrain-west.json"
new="$data/terrain-helios-13.json"
common=(-O -whole-module-optimization -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library)
"$swift" "${common[@]}" "$tmp/archive.swift" "$q/HeliosArchiveChecks.swift" -o "$tmp/host"
"$tmp/host" "$old4" "$old6" "$new"
# Original, independent old-four source fixture regression, unchanged tests.
node "$world/tests/export-city-oracle.mjs" --check "$tmp/oracle.json"
"$swift" "${common[@]}" "$tmp/archive.swift" "$world/tests/CityTileChecks.swift" -o "$tmp/legacy"
"$tmp/legacy" "$old4" "$tmp/oracle.json"
# Compile two actual faulty variants. Compiler success + exact runtime
# specific counterexample is required, not syntax rejection.
python3 - "$tmp/archive.swift" "$tmp" <<'PY'
from pathlib import Path
import sys
s=Path(sys.argv[1]).read_text();p=Path(sys.argv[2])
for key,a,b in [
 ("hash",'guard data.count==277524,CityArchiveDigest.hex(data)=="deb576054d5169a6f94f14c9ceabe10b6a41458347eb647f69ec29713f450529"','guard data.count==277524'),
 ("cache",'guard (1...4).contains(capacity)','guard (1...5).contains(capacity)')]:
 assert s.count(a)==1;(p/(key+'.swift')).write_text(s.replace(a,b,1))
PY
ulimit -c 0 || true
for name in hash cache;do
 "$swift" "${common[@]}" "$tmp/$name.swift" "$q/HeliosArchiveChecks.swift" -o "$tmp/$name"
 if "$tmp/$name" "$old4" "$old6" "$new" >"$tmp/$name.log" 2>&1;then echo "compiled $name mutant admitted" >&2;exit 1;fi
 case "$name" in hash) expected='mutated source hash';;cache) expected='resident cap';;esac
 grep -F "$expected" "$tmp/$name.log" | head -1
done
echo 'X36 compiled source-hash and capacity mutants rejected; old four/six preserved'
