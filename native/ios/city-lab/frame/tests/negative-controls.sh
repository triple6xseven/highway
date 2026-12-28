#!/bin/sh
# Independent negative controls of the exact host test entry point, using
# temporary mutants only. Expect the named assertion, not a compile failure.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
frame="$here/.."
world="$frame/../world"
assets="$frame/../../renderer/assets/contract"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT HUP INT TERM
ulimit -c 0 || true
python3 - "$frame/CityFrameBinding.swift" "$tmp" <<'PY'
from pathlib import Path
import sys
s=Path(sys.argv[1]).read_text();target=Path(sys.argv[2])
for name,old,new in (
 ('stale-world','worldCache.accepts(frame.world) && pack?.generation==frame.generation','pack?.generation==frame.generation'),
 ('culled-physics','physical.append(.init(id:p.key,ownerTile:tid,collider:collider,sourceAngle:p.angle,sourceScale:p.scale))\n                guard let pixels=visibleProjectedPixels[p.key] else {continue}','guard let pixels=visibleProjectedPixels[p.key] else {continue}\n                physical.append(.init(id:p.key,ownerTile:tid,collider:collider,sourceAngle:p.angle,sourceScale:p.scale))'),
 ('wrong-axis','[Float(c),0,Float(-s),0','[Float(c),0,Float(s),0'),
):
    assert s.count(old)==1,name
    (target/(name+'.swift')).write_text(s.replace(old,new))
PY
for mutant in stale-world culled-physics wrong-axis; do
  case "$mutant" in
    stale-world) expected='old tile revision retired';;
    culled-physics) expected='ownership / full cull';;
    wrong-axis) expected='matrix words';;
  esac
  swiftc -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library \
    "$world/CityTileArchive.swift" "$assets/NativeAssetCatalog.swift" "$tmp/$mutant.swift" "$here/CityFrameChecks.swift" -o "$tmp/checks"
  if "$tmp/checks" "$world/fixtures/HeliosOrbitalTiles.json" "$assets/catalog.v1.json" "$frame/fixtures/PalmPlacements.json" >"$tmp/$mutant.log" 2>&1; then
    echo "unexpected green: $mutant" >&2;exit 1
  fi
  grep -Fq "$expected" "$tmp/$mutant.log" || { cat "$tmp/$mutant.log" >&2;exit 1; }
  echo "CITY_FRAME_NEGATIVE_PASS $mutant: $expected"
done
