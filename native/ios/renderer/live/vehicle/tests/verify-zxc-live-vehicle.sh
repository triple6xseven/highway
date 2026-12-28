#!/bin/sh
# macOS: real v2 scene scope and real Metal material owner A/B. No app build,
# physical iPhone claim, source modification, or production renderer change.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/../../../../../.." && pwd)
renderer="$ROOT/native/ios/renderer"
core="$ROOT/native/ios/core/physics"
input="$ROOT/native/ios/platform/input"
vehicle="$renderer/live/vehicle"
mode=${1:-metal}
case "$mode" in metal|--ios-sdk) ;; *) echo 'Usage: verify-zxc-live-vehicle.sh [--ios-sdk]' >&2; exit 2;; esac
node --test "$vehicle/tests/source-vehicle-ranges.test.mjs"
tmp=$(mktemp -d "${TMPDIR:-/tmp}/highway-zxc-live-vehicle.XXXXXX")
trap 'rm -rf "$tmp"' EXIT HUP INT TERM
# Compile the actual existing v2 projection and restricted binding. No
# fake frame construction, substitute scenery, or project activation.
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
 "$renderer/live/CanyonLiveCoverage.swift" "$renderer/live/GroundedSceneProjection.swift" "$renderer/live/GroundedFullSceneProjection.swift" \
 "$renderer/materials/ZxcMaterialResource.swift" "$renderer/materials/ZxcMaterialMetal.swift" "$vehicle/ZxcLiveVehicleMetal.swift"
if [ "$mode" = --ios-sdk ]; then
 sdk=$(xcrun --sdk iphonesimulator --show-sdk-path)
 xcrun --sdk iphonesimulator swiftc -swift-version 5 -parse-as-library -typecheck -target "$(uname -m)-apple-ios16.0-simulator" -sdk "$sdk" "$@" "$input/surface/NativeArrowTouchSurface.swift"
 xcrun --sdk iphonesimulator metal -c "$renderer/materials/ZxcMaterialShaders.metal" -o "$tmp/ios-material.air"
 echo 'NATIVE_ZXC_LIVE_MATERIAL_SPLIT_SDK_TYPECHECK_PASS (not app runtime)'
else
 app="$tmp/LiveVehicleCheck.app/Contents"
 mkdir -p "$app/MacOS" "$app/Resources"
 cat > "$app/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>CFBundleExecutable</key><string>LiveVehicleCheck</string><key>CFBundleIdentifier</key><string>io.github.triple6xseven.highway.livevehiclecheck</string><key>CFBundlePackageType</key><string>APPL</string></dict></plist>
PLIST
 # The actual full-scene loader is part of the v2 projection capability.
 # Supply only the actual v2 assets, not replay/v1 fallback resources.
 cp "$renderer/scenery/full/CanyonFullScenery.json" "$renderer/scenery/full/CanyonFullScenery.bin" "$app/Resources/"
 swiftc -O -swift-version 5 -parse-as-library "$@" "$vehicle/tests/ZxcLiveVehicleChecks.swift" -o "$app/MacOS/LiveVehicleCheck"
 xcrun -sdk macosx metal -c "$renderer/scenery/CanyonScenery.metal" -o "$tmp/canyon.air"
 xcrun -sdk macosx metal -c "$renderer/NativeShaders.metal" -o "$tmp/road.air"
 xcrun -sdk macosx metal -c "$renderer/materials/ZxcMaterialShaders.metal" -o "$tmp/material.air"
 xcrun -sdk macosx metallib "$tmp/canyon.air" "$tmp/road.air" "$tmp/material.air" -o "$tmp/vehicle.metallib"
 "$app/MacOS/LiveVehicleCheck" "$core/../Fixtures/ZxcSlice.json" "$core/../Fixtures/Slice.json" \
  "$renderer/assets/ZxcMobile.json" "$renderer/assets/materials/ZxcMobile.materials.json" "$tmp/vehicle.metallib"
fi
