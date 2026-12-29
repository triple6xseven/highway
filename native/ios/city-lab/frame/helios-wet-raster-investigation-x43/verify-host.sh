#!/bin/bash
set -euo pipefail
[[ $# == 1 ]] || { echo 'argument: CityComposedVisualAssetsV1 root';exit 2; }
here=$(cd "$(dirname "$0")"&&pwd);old="$here/../helios-wet-raster-x40";world="$here/../../world";terrain="$here/../terrain";assets=$(cd "$1"&&pwd)
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT;ulimit -c 0 || true
python3 "$here/prepare-mesa.py" "$tmp/MesaRasterFixture.swift" "$tmp/mesa.json"
gzip -dc "$old/SourceRaster.v1.json.gz" > "$tmp/swiftshader.json"
common=("$world/CityTileArchive.swift" "$terrain/visual-context-selection/CityTerrainVisualSelection.swift" "$terrain/visual-context-resource/CityTerrainVisualResource.swift" "$old/HostRasterChecks.swift")
compile(){ "${SWIFTC:-swiftc}" -O -whole-module-optimization -parse-as-library -swift-version 5 -module-cache-path "$tmp/modules" "${common[@]}" "$1" -o "$2"; }
compile "$tmp/MesaRasterFixture.swift" "$tmp/new"
"$tmp/new" "$tmp/mesa.json" "$assets"
if "$tmp/new" "$tmp/swiftshader.json" "$assets" > "$tmp/reject" 2>&1;then echo 'old SwiftShader witness silently admitted into distinct Mesa gate';exit 1;fi
grep -m1 'X40RasterError.source' "$tmp/reject"
compile "$old/RasterFixture.swift" "$tmp/old"
if "$tmp/old" "$tmp/mesa.json" "$assets" > "$tmp/reject" 2>&1;then echo 'new Mesa witness silently admitted into old SwiftShader gate';exit 1;fi
grep -m1 'X40RasterError.source' "$tmp/reject"
echo 'X43_DISTINCT_HOST_PASS both actual loaders reject other reference; original selection exact'
