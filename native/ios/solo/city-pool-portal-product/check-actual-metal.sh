#!/usr/bin/env bash
# projectedSportDir baseSportGraph Build54Graph nativeIosDir stockBase sidecar out
set -euo pipefail
force="$1";sport="$2";live="$3";ios="$4";base="$5";side="$6";out="$7"
temp="$(mktemp -d)";trap 'rm -rf "$temp"' EXIT
cp "$ios/nextgen-live/AppleTidalLiveMetalSmoke.swift.txt" "$temp/"
cp "$live/TidalLiveMetal.swift" "$temp/"
cp "$live/TidalVisibilityPlan.swift" "$temp/"
python3 - "$ios/nextgen-live/check-metal.sh" "$temp/check-metal.sh" <<'PY'
import sys
from pathlib import Path
s=Path(sys.argv[1]).read_text()
a='"$camera" "$here/TidalLiveMetal.swift"'
assert s.count(a)==1
Path(sys.argv[2]).write_text(s.replace(a,a+' "$here/TidalVisibilityPlan.swift"'))
PY
bash "$temp/check-metal.sh" "$force" "$sport" "$ios/nextgen" "$live/TidalLivePresentation.swift" "$base" "$side" "$out"
