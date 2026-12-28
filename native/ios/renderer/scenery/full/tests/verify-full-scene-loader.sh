#!/bin/sh
# macOS: CPU exact parser/visibility checks plus actual compiled Metal
# offscreen shader A/B. --cpu-only is explicit (no false GPU qualification).
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
renderer="$here/../../.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mode=${1:-metal}
case "$mode" in metal|--cpu-only) ;; *) echo 'Usage: verify-full-scene-loader.sh [--cpu-only]' >&2; exit 2;; esac
node "$here/generate-full-scene-rail.mjs" "$tmp/rail.json"
# Qualified v1 bundle loader is deliberately unmodified. Create a temporary
# host app resource container so actual v1 and v2 Metal pipelines can be
# compared as shipped without reimplementing v1 in test code.
app="$tmp/FullSceneCheck.app/Contents"
mkdir -p "$app/MacOS" "$app/Resources"
cat > "$app/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>CFBundleExecutable</key><string>FullSceneCheck</string><key>CFBundleIdentifier</key><string>io.github.triple6xseven.highway.fullscenecpu</string><key>CFBundlePackageType</key><string>APPL</string></dict></plist>
PLIST
cp "$renderer/scenery/CanyonScenery.json" "$renderer/scenery/CanyonScenery.bin" "$app/Resources/"
swiftc -O -swift-version 5 -parse-as-library \
 "$renderer/../core/SliceAsset.swift" "$renderer/NativeRendererMath.swift" "$renderer/MetalGeometry.swift" \
 "$renderer/scenery/CanyonSceneryData.swift" "$renderer/scenery/CanyonScenery.swift" \
 "$here/../CanyonFullSceneryData.swift" "$here/../CanyonFullSceneryMetal.swift" "$here/FullSceneLoaderChecks.swift" -o "$app/MacOS/FullSceneCheck"
if [ "$mode" = metal ]; then
 xcrun -sdk macosx metal -c "$renderer/scenery/CanyonScenery.metal" -o "$tmp/canyon.air"
 xcrun -sdk macosx metallib "$tmp/canyon.air" -o "$tmp/canyon.metallib"
 "$app/MacOS/FullSceneCheck" "$here/.." "$renderer/scenery" "$renderer/../core/Fixtures/Slice.json" \
   "$renderer/../core/Fixtures/ZxcSlice.json" "$tmp/rail.json" "$tmp/canyon.metallib"
else
 "$app/MacOS/FullSceneCheck" "$here/.." "$renderer/scenery" "$renderer/../core/Fixtures/Slice.json" \
   "$renderer/../core/Fixtures/ZxcSlice.json" "$tmp/rail.json"
fi
