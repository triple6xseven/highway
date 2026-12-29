#!/bin/bash
# New files only. Canonical packs and original witness are read-only inputs.
# Usage: bash verify-draw.sh --cpu|--webgl|--iphoneos|--macos-metal PACK CITY_ASSETS ORIGINAL_TRACE
set -euo pipefail
[[ $# == 4 ]] || exit 64
mode=$1; pack=$2; global=$3; trace=$4
here=$(cd "$(dirname "$0")" && pwd); terrain="$here/.."; world="$terrain/../../world"
resource=${CONTEXT_RESOURCE_SWIFT:-"$terrain/visual-context-resource/CityTerrainVisualResource.swift"}
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
node "$here/make-context-shader.mjs" "$tmp/Context.metal"
common=("$world/CityTileArchive.swift" "$terrain/visual-context-selection/CityTerrainVisualSelection.swift" "$resource")
case "$mode" in
--iphoneos)
    sdk=$(xcrun --sdk iphoneos --show-sdk-path)
    xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios18.0 -sdk "$sdk" "${common[@]}"       "$terrain/CityTerrainPack.swift" "$terrain/metal/CityStockTerrainContract.swift" "$here/CityTerrainContextDrawPlan.swift" "$here/CityTerrainContextMetal.swift"
    xcrun --sdk iphoneos metal -fno-fast-math -c "$tmp/Context.metal" -o "$tmp/Context.air"
    xcrun --sdk iphoneos metallib "$tmp/Context.air" -o "$tmp/Context.metallib"
    echo 'CONTEXT_IPHONEOS_SDK_OK source typechecked + real metallib, not GPU readback'; exit 0;;
--macos-metal)
    xcrun --sdk macosx metal -fno-fast-math -c "$tmp/Context.metal" -o "$tmp/Context.air"
    xcrun --sdk macosx metallib "$tmp/Context.air" -o "$tmp/Context.metallib"
    xcrun --sdk macosx swiftc -O -swift-version 5 -parse-as-library "${common[@]}" \
      "$terrain/CityTerrainPack.swift" "$terrain/metal/CityStockTerrainContract.swift" \
      "$here/CityTerrainContextDrawPlan.swift" "$here/CityTerrainContextMetal.swift" "$here/AppleOffscreenChecks.swift" -o "$tmp/readback"
    "$tmp/readback" "$pack" "$global" "$tmp/Context.metallib"; exit 0;;
--cpu|--webgl) ;;
*) exit 64;;
esac
node "$here/source-camera-check.mjs" "$trace" "$tmp/cameras.json"
swiftc=${SWIFTC:-swiftc}
flags=(-O -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules")
"$swiftc" "${flags[@]}" "${common[@]}" "$here/CityTerrainContextDrawPlan.swift" "$here/DrawPlanChecks.swift" -o "$tmp/check"
"$tmp/check" "$pack" "$global" "$trace" "$tmp/frames.json" "$tmp/cameras.json"
if [[ $mode == --webgl ]]; then
    node "$here/source-vertex-check.mjs" "$pack" "$global" "$tmp/frames.json"
    if node "$here/source-vertex-check.mjs" "$pack" "$global" "$tmp/frames.json" --legacy-baked-control >"$tmp/baked.log" 2>&1; then
        echo 'unqualified baked height passed on shared templates' >&2; exit 1
    fi
    grep -Fq 'source vertex mismatch' "$tmp/baked.log" || { cat "$tmp/baked.log" >&2; exit 1; }
    echo 'CONTEXT_SOURCE_WEBGL_CONTROL_REJECTED old prebaked shader on shared LODs'
fi
# Deliberately broken implementations of actual native staging, built and
# executed against the same source. Only an intended semantic failure counts.
python3 - "$here/CityTerrainContextDrawPlan.swift" "$tmp" <<'PY'
from pathlib import Path
import sys
s=Path(sys.argv[1]).read_text()
for name,source,mutant in [
    ('swapped','SIMD2(Float(bitPattern: $0.worldXWord), Float(bitPattern: $0.worldZWord))','SIMD2(Float(bitPattern: $0.worldZWord), Float(bitPattern: $0.worldXWord))'),
    ('stride','indexOffset: descriptor.indexOffsetBytes','indexOffset: descriptor.indexOffsetBytes / 2'),
    ('template','mesh.templates[i % 4]','mesh.templates[0]'),
    ('opaque','bin >= 4','false')
]:
    assert s.count(source)==1
    (Path(sys.argv[2])/(name+'.swift')).write_text(s.replace(source,mutant))
PY
for pair in swapped:origins stride:templateOrMaterial template:templateOrMaterial opaque:templateOrMaterial; do
    tag=${pair%:*}; expected=${pair#*:}
    "$swiftc" "${flags[@]}" "${common[@]}" "$tmp/$tag.swift" "$here/DrawPlanChecks.swift" -o "$tmp/bad"
    if "$tmp/bad" "$pack" "$global" "$trace" "$tmp/$tag.json" "$tmp/cameras.json" >"$tmp/log" 2>&1; then echo "unexpected green: $tag" >&2; exit 1; fi
    grep -Fq "CONTEXT_NATIVE_STAGING_FAIL $expected" "$tmp/log" || { cat "$tmp/log" >&2; exit 1; }
    echo "CONTEXT_NATIVE_MUTANT_REJECTED $tag $expected"
done
