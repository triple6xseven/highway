#!/bin/bash
# Actual original source + native numeric gate. Apple MSL compile separate.
set -euo pipefail
mode=${1:---host}
here=$(cd "$(dirname "$0")"&&pwd);world="$here/../../world"
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT
node "$here/translate-sky.mjs" --check
if [[ $mode == --iphoneos ]];then
    [[ "$(uname -s)" == Darwin ]] || { echo 'actual Apple SDK required' >&2;exit 69; }
    sdk=$(xcrun --sdk iphoneos --show-sdk-path)
    xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -target arm64-apple-ios18.0 -sdk "$sdk" -typecheck       "$world/CityTileArchive.swift" "$here/CityAdvancedSkyGeometry.swift"
    xcrun --sdk iphoneos metal -fno-fast-math -c "$here/CityAdvancedSky.metal" -o "$tmp/Sky.air"
    xcrun --sdk iphoneos metallib "$tmp/Sky.air" -o "$tmp/Sky.metallib"
    test -s "$tmp/Sky.metallib"
    echo 'X33_SKY_IPHONEOS_SDK_OK source geometry/packet + actual MSL/metallib; typed shared encoder typechecked in integrated X33 source gate, no GPU'
    exit 0
fi
[[ $mode == --host || $mode == --mutants ]] || exit 64
node "$here/generate-sky-source.mjs" "$tmp/source"
node "$here/generate-sky-source.mjs" "$tmp/repeat"
diff -qr "$tmp/source" "$tmp/repeat"
for f in SkyPositions.bin SkyIndices.bin SkyVertex.glsl SkyFragment.glsl SkyManifest.json;do
    cmp "$here/fixtures/$f" "$tmp/source/$f"
done
node "$here/source-webgl-check.mjs" "$tmp/source" "$tmp/webgl.json"
cc=${SWIFTC:-swiftc}
flags=(-Onone -whole-module-optimization -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules")
src="$here/CityAdvancedSkyGeometry.swift";testsrc="$here/SkyHostChecks.swift"
build(){ "$cc" "${flags[@]}" "$world/CityTileArchive.swift" "$1" "$2" -o "$3"; }
build "$src" "$testsrc" "$tmp/host"
"$tmp/host" "$tmp/source" "$tmp/webgl.json"
if [[ $mode == --mutants ]];then
    python3 - "$src" "$testsrc" "$tmp" <<'PY'
from pathlib import Path
import sys
a=Path(sys.argv[1]).read_text();b=Path(sys.argv[2]).read_text();d=Path(sys.argv[3])
for tag,source,left,right in [
 ('unchecked-geometry',a,'CityArchiveDigest.hex(positions)==vertexSHA256','true'),
 ('accept-metal-clip',a,'guard same(projection,expected,1e-12)','guard true'),
 ('accept-pc-air',a,'sourceSky[5].z==0,','true,'),
 ('witness-no-eotf',b,'x<=0.04045 ? x*0.0773993808:pow(x*0.9478672986+0.0521327014,2.4)','x'),
 ('witness-no-corona',b,'if deep>0.001{','if false{'),
]:
 assert source.count(left)==1,tag
 (d/(tag+'.swift')).write_text(source.replace(left,right,1))
PY
    for tag in unchecked-geometry accept-metal-clip accept-pc-air witness-no-eotf witness-no-corona;do
        case "$tag" in
          witness-*) build "$src" "$tmp/$tag.swift" "$tmp/bad"; expected='actual original sky fixed LOD0 numeric max';;
          *) build "$tmp/$tag.swift" "$testsrc" "$tmp/bad"; expected='invalid source admitted';;
        esac
        if "$tmp/bad" "$tmp/source" "$tmp/webgl.json" >"$tmp/bad.log" 2>&1;then echo "unexpected green $tag" >&2;exit 1;fi
        grep -Fq "X33_SKY_HOST_FAIL $expected" "$tmp/bad.log" || { cat "$tmp/bad.log" >&2;exit 1; }
        echo "X33_SKY_COMPILED_MUTANT_REJECTED $tag $expected"
    done
fi
