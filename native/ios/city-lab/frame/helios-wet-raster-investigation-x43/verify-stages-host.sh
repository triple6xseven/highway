#!/bin/bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);old="$here/../helios-wet-raster-x40";terrain="$here/../terrain";world="$here/../../world"
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT
node "$terrain/visual-context-draw/make-context-shader.mjs" "$tmp/context.metal"
python3 "$here/shader_stages.py" --metal "$tmp/context.metal" "$tmp/stage.metal"
python3 "$here/prepare-apple-stages.py" "$tmp/AppleStages.swift" "$tmp/stage-pair.json"
"${SWIFTC:-swiftc}" -frontend -parse -swift-version 5 "$tmp/AppleStages.swift"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -parse-as-library -swift-version 5 -module-cache-path "$tmp/modules" \
 "$world/CityTileArchive.swift" "$terrain/visual-context-selection/CityTerrainVisualSelection.swift" "$terrain/visual-context-resource/CityTerrainVisualResource.swift" \
 "$old/RasterFixture.swift" "$here/StageFixture.swift" "$here/StageFixtureHostChecks.swift" -o "$tmp/check"
"$tmp/check" "$tmp/stage-pair.json"
