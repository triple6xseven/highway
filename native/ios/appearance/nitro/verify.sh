#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mode=${1:---host}
files=("$here/../finish/NativeVehicleFinish.swift" "$here/NativeNitroLook.swift" "$here/NativeNitroGarage.swift" "$here/NativeNitroBoardController.swift")
node "$here/tests/source-oracle.mjs" "$tmp/source.json" "$tmp/fragment.glsl"
python3 "$here/tests/derivative-oracle.py" "$here/tests/gles-reference.json"
case "$mode" in
--host)
    opts=(-swift-version 5)
    if [[ $(uname -s) == Linux ]]; then opts+=(-use-ld=lld); fi
    "${SWIFTC:-swiftc}" -module-cache-path "$tmp/cache" "${opts[@]}" "${files[@]}" "$here/tests/NitroChecks.swift" -o "$tmp/checks"
    "$tmp/checks" "$tmp/source.json"
    ;;
--source-gles)
    MESA_SHADER_CACHE_DISABLE=true python3 "$here/tests/capture-glyphs.py" "$tmp/fragment.glsl" "$tmp/glyphs.json"
    # Allow at most one 8-bit LSB for cross-driver rounding; four shapes and
    # every pixel are compared, and source fingerprint must be unchanged.
    python3 - "$here/tests/gles-reference.json" "$tmp/glyphs.json" <<'PY'
import json,sys
r,s=(json.load(open(f)) for f in sys.argv[1:])
assert r["dimension"]==s["dimension"]==64 and r["glslSHA256"]==s["glslSHA256"]
def red(a):return [v for count,v in a for _ in range(count)]
for x,y in zip(r["rle"],s["rle"],strict=True):
 a,b=map(red,(x,y));assert len(a)==len(b)==4096 and max(abs(i-j) for i,j in zip(a,b))<=1
print("NITRO_GLYPH_REFERENCE_PASS")
PY
    ;;
--sdk|--apple)
    [[ $(uname -s) == Darwin ]]
    sdk=$(xcrun --sdk iphoneos --show-sdk-path)
    xcrun --sdk iphoneos swiftc -swift-version 5 -module-cache-path "$tmp/cache" -sdk "$sdk" -target arm64-apple-ios16.0 -parse-as-library -whole-module-optimization -emit-object "${files[@]}" -o "$tmp/ui.o"
    file "$tmp/ui.o" | grep -E 'Mach-O 64-bit object arm64'
    xcrun --sdk iphoneos metal -c "$here/NativeNitroOrnament.metal" -o "$tmp/ornament.air"
    xcrun --sdk iphoneos metallib "$tmp/ornament.air" -o "$tmp/ornament.metallib";test -s "$tmp/ornament.metallib"
    echo NITRO_UIKIT_IPHONEOS_OBJECT_AND_METALLIB_PASS
    if [[ $mode == --apple ]]; then
        xcrun --sdk macosx swiftc -parse-as-library -module-cache-path "$tmp/cache-mac" "$here/tests/NitroMetalChecks.swift" -o "$tmp/metal"
        "$tmp/metal" "$here/NativeNitroOrnament.metal" "$here/tests/gles-reference.json"
    fi
    ;;
*) echo 'verify.sh --host | --source-gles | --sdk | --apple'; exit 2;;
esac
