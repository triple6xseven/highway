#!/bin/sh
# Compiler failures cannot count as mutant detections. No source mutation of
# the real checkout; every candidate is a disposable compile-only copy.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
world="$here/../.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
node "$here/export-west-archive.mjs" "$tmp/west.json"
python3 - "$world/CityTileArchive.swift" "$tmp" <<'PY'
import sys
from pathlib import Path
source=Path(sys.argv[1]).read_text();out=Path(sys.argv[2])
mutants={
 'untouched':None,
 'skip-source-lock':('data.count==129503,CityArchiveDigest.hex(data)=="f17ff239611eabd97d7ceef571ca8fabcc092ccad175f6f329d72f3c4a0cbba8"','data.count==129503'),
 'remove-four-cap':('requested.count<=capacity,',''),
 'ignore-foreign-lease':('lease==window.lease && current?.revision==window.revision','current?.revision==window.revision'),
 'ignore-current-revision':('lease==window.lease && current?.revision==window.revision','lease==window.lease'),
 'retain-four-street-grid':('let (_,p)=try local(x,z);return try CityTileGrid.admittedStreetDistance(x,z,canonicalX:p.x)','_=try local(x,z);return try CityTileGrid.streetDistance(x,z)'),
}
for name,edit in mutants.items():
 text=source
 if edit:
  old,new=edit
  assert text.count(old)==1,(name,'mutation target drift')
  text=text.replace(old,new)
 (out/(name+'.swift')).write_text(text)
PY
for name in untouched skip-source-lock remove-four-cap ignore-foreign-lease ignore-current-revision retain-four-street-grid; do
  swiftc -O -swift-version 5 -parse-as-library "$tmp/$name.swift" "$here/CityWestArchiveMutationChecks.swift" -o "$tmp/checks"
  if "$tmp/checks" "$tmp/west.json" "$world/fixtures/HeliosOrbitalTiles.json" >"$tmp/result" 2>&1; then
    [ "$name" = untouched ] || { echo "MUTANT SURVIVED: $name";cat "$tmp/result";exit 1; }
    cat "$tmp/result"
  else
    [ "$name" != untouched ] || { cat "$tmp/result";exit 1; }
    grep -q '^WEST_ARCHIVE_MUTATION_GATE FAIL:' "$tmp/result" || { cat "$tmp/result";exit 1; }
    echo "$name: $(cat "$tmp/result")"
  fi
done
