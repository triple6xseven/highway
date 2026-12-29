#!/bin/bash
set -euo pipefail
[[ $(uname -s) == Darwin ]] || { echo 'actual Apple SDK/Metal host required';exit 2; }
[[ $# == 1 ]] || { echo 'argument: CityComposedVisualAssetsV1 root';exit 2; }
here=$(cd "$(dirname "$0")"&&pwd);old="$here/../helios-wet-raster-x40";diag="$here/../helios-wet-raster-diagnostics-x42";assets=$(cd "$1"&&pwd)
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT;ulimit -c 0 || true
python3 "$here/prepare-mesa.py" "$tmp/MesaRasterFixture.swift" "$tmp/source-mesa-raster.json"
node "$here/../terrain/visual-context-draw/make-context-shader.mjs" "$tmp/context.metal"
python3 "$old/negative-shader.py" "$tmp/context.metal" "$tmp/negative.metal"
python3 "$diag/prepare.py" "$tmp/AppleRasterDiagnostics.swift"
for sdk in iphoneos macosx;do
 for shader in context negative;do
  xcrun --sdk "$sdk" metal -fno-fast-math -c "$tmp/$shader.metal" -o "$tmp/$shader-$sdk.air"
  xcrun --sdk "$sdk" metallib "$tmp/$shader-$sdk.air" -o "$tmp/$shader-$sdk.metallib"
  [[ -s "$tmp/$shader-$sdk.metallib" ]]
 done
done
world="$here/../../world";terrain="$here/../terrain"
xcrun --sdk macosx swiftc -O -whole-module-optimization -parse-as-library -swift-version 5 \
 "$world/CityTileArchive.swift" "$terrain/visual-context-selection/CityTerrainVisualSelection.swift" "$terrain/visual-context-resource/CityTerrainVisualResource.swift" \
 "$tmp/MesaRasterFixture.swift" "$old/RasterHalf.swift" "$diag/RasterDiagnostics.swift" "$tmp/AppleRasterDiagnostics.swift" -o "$tmp/check"
"$tmp/check" "$tmp/source-mesa-raster.json" "$assets" "$tmp/context-macosx.metallib" "$tmp/negative-macosx.metallib"
echo 'X43_MESA_REFERENCE_APPLE_PASS distinct analytic-qualified original Mesa comparison only; X40 original SwiftShader result unchanged'
