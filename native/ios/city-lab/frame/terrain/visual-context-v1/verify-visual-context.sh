#!/usr/bin/env bash
# Independent actual original source, exact resource/traffic negative gates.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(cd "$here/../../../../../.." && pwd)"
terrain="$(dirname "$here")"
generator="$here/terrain-visual-context.mjs"
if [[ $# != 1 || ! -f "$1" ]]; then
    echo 'Usage: verify-visual-context.sh <exact X27 original traffic visual oracle.json>' >&2
    exit 64
fi
oracle="$(realpath "$1")"
modules="$(realpath "${HIGHWAY_NODE_MODULES:-$root/node_modules}")"
export HIGHWAY_NODE_MODULES="$modules"
temp="$(mktemp -d)"
trap 'rm -rf "$temp"' EXIT
name=CityTerrainVisualContextV1
mkdir "$temp/a" "$temp/b"
a="$temp/a/$name"
b="$temp/b/$name"
node "$generator" --build "$a"
node "$generator" --build "$b"
diff -r "$a" "$b"
node "$generator" --verify "$a"
node "$here/verify-traffic-heights.mjs" "$a" "$oracle"
reject() {
    local label="$1" match="$2";shift 2
    if "$@" >"$temp/$label.log" 2>&1; then
        echo "Unexpected acceptance: $label" >&2
        exit 1
    fi
    if ! grep -Fq "$match" "$temp/$label.log"; then
        cat "$temp/$label.log" >&2
        echo "Wrong failure for $label" >&2
        exit 1
    fi
    echo "CITY_TERRAIN_VISUAL_CONTEXT_RED $label"
}
clone() { mkdir "$temp/$1";cp -R "$a" "$temp/$1/$name"; }
flip() {
    python3 - "$1" <<'PY'
from pathlib import Path
import sys
p=Path(sys.argv[1]);a=bytearray(p.read_bytes());a[len(a)//2]^=1;p.write_bytes(a)
PY
}
for f in TerrainRegions.bin TerrainLODVertices.bin TerrainLODIndices.bin HeightField.r32f; do
    label="wrong-${f%%.*}"
    clone "$label";flip "$temp/$label/$name/$f"
    reject "$label" "$f SHA256" node "$generator" --verify "$temp/$label/$name"
done
clone wrongManifest;flip "$temp/wrongManifest/$name/TerrainVisualContextManifest.json"
reject wrongManifest 'manifest is not exact reviewed source receipt' node "$generator" --verify "$temp/wrongManifest/$name"
clone extraFile;touch "$temp/extraFile/$name/extra"
reject extraFile 'Expected values to be strictly deep-equal' node "$generator" --verify "$temp/extraFile/$name"
clone missingFile;rm "$temp/missingFile/$name/TerrainRegions.bin"
reject missingFile 'Expected values to be strictly deep-equal' node "$generator" --verify "$temp/missingFile/$name"
clone symlinkFile;rm "$temp/symlinkFile/$name/TerrainRegions.bin";ln -s "$a/TerrainRegions.bin" "$temp/symlinkFile/$name/TerrainRegions.bin"
reject symlinkFile 'TerrainRegions.bin invalid layout/size' node "$generator" --verify "$temp/symlinkFile/$name"
cp "$oracle" "$temp/traffic-mutant.json";flip "$temp/traffic-mutant.json"
reject wrongTraffic 'exact reviewed X27 original traffic oracle SHA' node "$here/verify-traffic-heights.mjs" "$a" "$temp/traffic-mutant.json"
# There must be no overwrite even with an otherwise valid exact producer.
reject existingOutput 'EEXIST' node "$generator" --build "$b"
diff -r "$a" "$b"

# Three source-semantic test mutants. A separate disposable filesystem mirror
# only links the immutable exact checkout inputs. The actual tracked source,
# original archive and owner resources are never modified.
mirror="$temp/mirror"
mq="$mirror/native/ios/city-lab/frame/terrain/visual-context-v1"
mkdir -p "$mq" "$mirror/native/ios/city-lab/package"
ln -s "$root/.git" "$mirror/.git"
ln -s "$terrain/fixtures" "$(dirname "$mq")/fixtures"
ln -s "$terrain/advanced-visual-source-qualification" "$(dirname "$mq")/advanced-visual-source-qualification"
ln -s "$root/native/ios/city-lab/package/CityPracticeAssets.json" "$mirror/native/ios/city-lab/package/CityPracticeAssets.json"
mutant() {
    local label="$1" old="$2" new="$3" match="$4"
    python3 - "$generator" "$mq/mutant.mjs" "$old" "$new" <<'PY'
from pathlib import Path
import sys
s=Path(sys.argv[1]).read_text()
assert s.count(sys.argv[3])==1
Path(sys.argv[2]).write_text(s.replace(sys.argv[3],sys.argv[4]))
PY
    mkdir "$temp/$label"
    reject "$label" "$match" node "$mq/mutant.mjs" --record-reference "$temp/$label/$name"
    [[ ! -e "$temp/$label/$name" ]]
}
mutant metadataError 'rb.writeDoubleLE(r.full,off+8)' 'rb.writeDoubleLE(0,off+8)' 'source region '
mutant wrongLOD 'bin=region.coarse<max?3:region.full<max?2:1' 'bin=1' 'exact source bin + row + origin'
mutant noOuter 'if(farX*farX+farZ*farZ+farY*farY>=solid2)bin+=4' 'if(false)bin+=4' 'exact source bin + row + origin'
echo 'CITY_TERRAIN_VISUAL_CONTEXT_GATE_PASS positive=2 sourceMutants=3 resourceAndOracleRed=10 admission=false'
