#!/bin/sh
# macOS: exact original/native restricted source projection, plus actual
# Metal full resource capability and host touch binding scoped integration.
# --cpu-only runs source coverage only, not a Metal/owner qualification.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/../../../../.." && pwd)
renderer="$ROOT/native/ios/renderer"
core="$ROOT/native/ios/core/physics"
input="$ROOT/native/ios/platform/input"
here="$renderer/live/tests"
mode=${1:-metal}
case "$mode" in metal|--cpu-only|--ios-sdk) ;; *) echo 'Usage: verify-zxc-full-scene-projection.sh [--cpu-only|--ios-sdk]' >&2;exit 2;; esac
tmp=$(mktemp -d "${TMPDIR:-/tmp}/highway-zxc-v2-projection.XXXXXX")
trap 'rm -rf "$tmp"' EXIT HUP INT TERM
node "$here/probe-zxc-v2-rail.mjs" "$tmp/source.json"
# Compile the actual existing restricted owner and v1 pure spring helper with
# the new full-scene loader/ribbon; do not generate or modify the app project.
set -- \
 "$core/../SliceAsset.swift" "$renderer/NativeRendererMath.swift" "$renderer/MetalGeometry.swift" \
 "$renderer/scenery/CanyonSceneryData.swift" "$renderer/scenery/CanyonScenery.swift" \
 "$renderer/scenery/full/CanyonFullSceneryData.swift" "$renderer/scenery/full/CanyonFullSceneryMetal.swift" "$renderer/scenery/full/CanyonFullRibbon.swift" \
 "$core/math/PassReferenceTrig.swift" "$core/TickClock.swift" "$core/PassDrivetrain.swift" "$core/StockPassData.generated.swift" \
 "$core/assists/PassAssists.swift" "$core/assists/PassAssistData.generated.swift" \
 "$core/tires/PassTires.swift" "$core/tires/StockPassTireData.generated.swift" \
 "$core/suspension/PassSuspension.swift" "$core/suspension/PassSuspensionData.generated.swift" \
 "$core/integration/PassMotion.swift" "$core/integration/PassMotionData.generated.swift" \
 "$core/route/CanyonPassRoute.swift" "$core/route/CanyonRouteData.generated.swift" \
 "$core/rail/CanyonRailContact.swift" "$core/rail/StockRailData.generated.swift" \
 "$core/session/GroundedPassSession.swift" "$core/session/PassSessionData.generated.swift" \
 "$core/ride/GroundedCanyonRide.swift" "$core/ride/GroundedZxcSportLab.swift" "$core/frame/GroundedRideFrameAdapter.swift" \
 "$input/LandscapeArrowInput.swift" "$input/LandscapeArrowData.generated.swift" \
 "$input/surface/ArrowTouchDispatch.swift" "$input/surface/ArrowSurfaceLayout.swift" "$input/binding/ZxcSportTouchBinding.swift" \
 "$renderer/live/CanyonLiveCoverage.swift" "$renderer/live/GroundedSceneProjection.swift" "$renderer/live/GroundedFullSceneProjection.swift"
if [ "$mode" = --ios-sdk ]; then
 sdk=$(xcrun --sdk iphonesimulator --show-sdk-path)
 xcrun --sdk iphonesimulator swiftc -swift-version 5 -parse-as-library -typecheck -target "$(uname -m)-apple-ios16.0-simulator" -sdk "$sdk" "$@" "$input/surface/NativeArrowTouchSurface.swift"
 echo 'NATIVE_ZXC_V2_PROJECTION_SDK_TYPECHECK_PASS (not app runtime)'
else
 # ONLY v2 assets in this host app bundle. A stale v1 fallback cannot pass.
 app="$tmp/FullLiveProjectionCheck.app/Contents"
 mkdir -p "$app/MacOS" "$app/Resources"
 cat > "$app/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>CFBundleExecutable</key><string>FullLiveProjectionCheck</string><key>CFBundleIdentifier</key><string>io.github.triple6xseven.highway.fullgroundedprojectioncheck</string><key>CFBundlePackageType</key><string>APPL</string></dict></plist>
PLIST
 cp "$renderer/scenery/full/CanyonFullScenery.json" "$renderer/scenery/full/CanyonFullScenery.bin" "$app/Resources/"
 swiftc -O -swift-version 5 -parse-as-library "$@" "$here/GroundedFullSceneProjectionChecks.swift" -o "$app/MacOS/FullLiveProjectionCheck"
 if [ "$mode" = metal ]; then
  xcrun -sdk macosx metal -c "$renderer/scenery/CanyonScenery.metal" -o "$tmp/canyon.air"
  xcrun -sdk macosx metal -c "$renderer/NativeShaders.metal" -o "$tmp/road.air"
  xcrun -sdk macosx metallib "$tmp/canyon.air" "$tmp/road.air" -o "$tmp/full.metallib"
  "$app/MacOS/FullLiveProjectionCheck" "$core/../Fixtures/ZxcSlice.json" "$renderer/scenery" "$tmp/source.json" "$tmp/full.metallib"
 else
  "$app/MacOS/FullLiveProjectionCheck" "$core/../Fixtures/ZxcSlice.json" "$renderer/scenery" "$tmp/source.json"
 fi
fi
