#!/bin/bash
# Keep the historical X29 standalone gate unchanged, and the composed
# pass separate. Never run/activate the candidate in the installed app.
set -euo pipefail
[[ $# == 3 ]] || { echo 'usage: verify-composition.sh --cpu|--iphoneos|--macos-metal PACK CITY_ASSETS' >&2; exit 64; }
mode=$1;pack=$2;city=$3
here=$(cd "$(dirname "$0")"&&pwd); terrain="$here/.."; draw="$terrain/visual-context-draw"; world="$terrain/../../world"
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT
node "$draw/make-context-shader.mjs" "$tmp/Context.metal"
common=("$world/CityTileArchive.swift" "$terrain/visual-context-selection/CityTerrainVisualSelection.swift" "$terrain/visual-context-resource/CityTerrainVisualResource.swift")
metal=("$terrain/CityTerrainPack.swift" "$terrain/metal/CityStockTerrainContract.swift" "$draw/CityTerrainContextDrawPlan.swift" "$draw/CityTerrainContextMetal.swift")
case "$mode" in
--iphoneos)
    sdk=$(xcrun --sdk iphoneos --show-sdk-path)
    xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios18.0 -sdk "$sdk" "${common[@]}" "${metal[@]}" "$here/CompositionMetalChecks.swift"
    xcrun --sdk iphoneos metal -fno-fast-math -c "$tmp/Context.metal" -o "$tmp/Context.air"
    xcrun --sdk iphoneos metallib "$tmp/Context.air" -o "$tmp/Context.metallib"
    echo 'CONTEXT_COMPOSITION_IPHONEOS_SDK_OK source typechecked + real metallib, GPU not executed'
    exit 0;;
--macos-metal)
    xcrun --sdk macosx metal -fno-fast-math -c "$tmp/Context.metal" -o "$tmp/Context.air"
    xcrun --sdk macosx metallib "$tmp/Context.air" -o "$tmp/Context.metallib"
    # Preserve the actual old standalone readback gate before new composition.
    xcrun --sdk macosx swiftc -O -swift-version 5 -parse-as-library "${common[@]}" "${metal[@]}" "$draw/AppleOffscreenChecks.swift" -o "$tmp/old"
    "$tmp/old" "$pack" "$city" "$tmp/Context.metallib"
    xcrun --sdk macosx swiftc -O -swift-version 5 -parse-as-library "${common[@]}" "${metal[@]}" "$here/CompositionMetalChecks.swift" -o "$tmp/new"
    "$tmp/new" "$pack" "$city" "$tmp/Context.metallib"
    exit 0;;
--cpu) ;;
*) exit 64;;
esac
swiftc=${SWIFTC:-swiftc}
flags=(-O -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules")
node "$here/capture-composed-source.mjs" "$tmp/actual.json"
"$swiftc" "${flags[@]}" "${common[@]}" "$draw/CityTerrainContextDrawPlan.swift" "$here/CompositionPlanChecks.swift" -o "$tmp/check"
"$tmp/check" "$pack" "$city" "$tmp/actual.json"
python3 - "$draw/CityTerrainContextDrawPlan.swift" "$tmp" <<'PY'
from pathlib import Path
import sys
s=Path(sys.argv[1]).read_text()
a=s.index('    @MainActor static func prepare(cache:')
p=s[:a];s=s[a:]
for name,source,mutant in [
    ('foreign','guard cache.isCurrentSelection(receipt) else {throw CityTerrainContextDrawError.stale}',None),
    ('retired','guard cache.isCurrentSelection(receipt) else {throw CityTerrainContextDrawError.stale}',None),
    ('eye','m[0].x==Float(v.eye[0]),',''),
    ('reach','m[13].x==Float(v.reach)','true'),
    ('clip','let packed=try CityTerrainContextClip.pack(glClipColumns,planes:v.planes)',
     'let packed=glClipColumns.map {SIMD4(Float($0.x),Float($0.y),Float($0.z),Float($0.w))}')
]:
    if name in ('foreign','retired'):
        assert s.count(source)==2
        if name=='foreign':out=s.replace(source,'',1)
        else:
            i=s.rindex(source);out=s[:i]+s[i:].replace(source,'',1)
    else:
        assert s.count(source)==1
        out=s.replace(source,mutant)
    (Path(sys.argv[2])/(name+'.swift')).write_text(p+out)
PY
for pair in foreign:acceptedStale retired:acceptedStale eye:acceptedInvalid reach:acceptedInvalid clip:acceptedInvalid; do
    tag=${pair%:*}; expected=${pair#*:}
    "$swiftc" "${flags[@]}" "${common[@]}" "$tmp/$tag.swift" "$here/CompositionPlanChecks.swift" -o "$tmp/bad"
    if "$tmp/bad" "$pack" "$city" "$tmp/actual.json" >"$tmp/log" 2>&1; then echo "unexpected green: $tag" >&2; exit 1;fi
    grep -Fq "CONTEXT_COMPOSITION_FAIL $expected" "$tmp/log" || { cat "$tmp/log" >&2; exit 1; }
    echo "CONTEXT_COMPOSITION_NATIVE_MUTANT_REJECTED $tag $expected"
done
