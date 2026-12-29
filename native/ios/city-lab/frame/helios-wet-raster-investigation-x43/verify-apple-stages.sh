#!/bin/bash
set -euo pipefail
[[ $(uname -s) == Darwin ]] || { echo 'actual Apple SDK/Metal host required';exit 2; }
[[ $# == 1 ]] || { echo 'argument: CityComposedVisualAssetsV1 root';exit 2; }
here=$(cd "$(dirname "$0")"&&pwd);old="$here/../helios-wet-raster-x40";assets=$(cd "$1"&&pwd)
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT;ulimit -c 0 || true
gzip -dc "$old/SourceRaster.v1.json.gz" > "$tmp/original.json"
node "$here/../terrain/visual-context-draw/make-context-shader.mjs" "$tmp/context.metal"
python3 "$here/shader_stages.py" --metal "$tmp/context.metal" "$tmp/stage.metal"
python3 "$here/prepare-apple-stages.py" "$tmp/AppleStages.swift" "$tmp/stage-pair.json"
for sdk in iphoneos macosx;do
 xcrun --sdk "$sdk" metal -fno-fast-math -c "$tmp/stage.metal" -o "$tmp/stage-$sdk.air"
 xcrun --sdk "$sdk" metallib "$tmp/stage-$sdk.air" -o "$tmp/stage-$sdk.metallib"
done
world="$here/../../world";terrain="$here/../terrain"
xcrun --sdk macosx swiftc -O -whole-module-optimization -parse-as-library -swift-version 5 \
 "$world/CityTileArchive.swift" "$terrain/visual-context-selection/CityTerrainVisualSelection.swift" "$terrain/visual-context-resource/CityTerrainVisualResource.swift" \
 "$old/RasterFixture.swift" "$here/StageFixture.swift" "$tmp/AppleStages.swift" -o "$tmp/check"
"$tmp/check" "$tmp/original.json" "$assets" "$tmp/stage-macosx.metallib" "$tmp/stage-pair.json"
