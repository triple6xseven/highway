#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
terrain="$(dirname "$here")"
lab="$(cd "$terrain/../.." && pwd)"
scratch="$(mktemp -d)"
trap 'rm -rf "$scratch"' EXIT
if [[ $# -eq 0 ]]; then
    ctx="$scratch/CityTerrainVisualContextV1"; city="$scratch/CityPracticeAssets"
    node "$terrain/visual-context-v1/terrain-visual-context.mjs" --build "$ctx"
    python3 "$lab/package/prepare_city_assets.py" prepare "$city"
elif [[ $# -eq 2 ]]; then
    ctx="$1"; city="$2"
else
    echo 'Usage: bash verify-resource.sh [CityTerrainVisualContextV1 CityPracticeAssets]' >&2; exit 64
fi
swiftc="${SWIFTC:-swiftc}"
flags=(-O -whole-module-optimization -parse-as-library -swift-version 5 -module-cache-path "$scratch/modules")
files=("$lab/world/CityTileArchive.swift" "$terrain/visual-context-selection/CityTerrainVisualSelection.swift")
source="$here/CityTerrainVisualResource.swift"
"$swiftc" --version
"$swiftc" "${flags[@]}" "${files[@]}" "$source" "$here/ResourceChecks.swift" -o "$scratch/positive"
"$scratch/positive" "$ctx" "$city"
# An accepting program, or a compile/fixture error, is not a detection.
python3 - "$source" "$scratch" <<'PY'
from pathlib import Path
import sys
s=Path(sys.argv[1]).read_text()
for name,old,new in [
    ('skipHeightSeal','CityArchiveDigest.hex(data) == sha','name == "HeightField.r32f" || CityArchiveDigest.hex(data) == sha'),
    ('allowExtra','guard missing.remove(name) != nil else { throw Failure.layout("context inventory") }','_ = missing.remove(name)'),
    ('followDirectory','O_DIRECTORY | O_NOFOLLOW','O_DIRECTORY'),
]:
    assert s.count(old)==1
    (Path(sys.argv[2])/(name+'.swift')).write_text(s.replace(old,new))
PY
for mutant in skipHeightSeal allowExtra followDirectory; do
    case "$mutant" in
      skipHeightSeal) expected='accepted HeightField.r32f byte';;
      allowExtra) expected='accepted unexpected hidden file';;
      followDirectory) expected='accepted symlinked directory';;
    esac
    "$swiftc" "${flags[@]}" "${files[@]}" "$scratch/$mutant.swift" "$here/ResourceChecks.swift" -o "$scratch/bad"
    if "$scratch/bad" "$ctx" "$city" >"$scratch/$mutant.log" 2>&1; then echo "undetected: $mutant"; exit 1; fi
    grep -F "$expected" "$scratch/$mutant.log"
    echo "CITY_VISUAL_RESOURCE_MUTANT_REJECTED $mutant"
done
# A forged value must not type-check in a different Swift source file,
# even within this module. Check the actual accessibility diagnostic.
cat >"$scratch/Forge.swift" <<'SWIFT'
import Foundation
func forge(_ r: CityTerrainVisualResource) -> CityTerrainVisualResource {
    CityTerrainVisualResource(selection: r.selection, vertices: Data(), indices: r.indices,
                              height: r.heightField, templates: r.templates, textures: r.textures,
                              vertexGLSL: r.vertexGLSL, fragmentGLSL: r.fragmentGLSL)
}
SWIFT
if "$swiftc" -typecheck -swift-version 5 -module-cache-path "$scratch/modules" \
    "${files[@]}" "$source" "$scratch/Forge.swift" >"$scratch/forge.log" 2>&1; then
    echo 'unverified direct construction unexpectedly available'; exit 1
fi
grep -Fq "inaccessible due to 'private' protection level" "$scratch/forge.log" || { cat "$scratch/forge.log"; exit 1; }
echo 'CITY_VISUAL_RESOURCE_PRIVATE_INIT_PASS'
