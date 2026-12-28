#!/bin/bash
# Narrow original crest/rack + real Apple visual source qualification.
# No strict trajectory rerun, app build, signing, production or release.
set -euo pipefail
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
root=$(CDPATH= cd -- "$here/../../../.." && pwd)
cd "$root"
base=7d0210069d27d2e148cdae91192365f02a593f5b
pin=2bb35b1ea71b80acae63d5effbf8e616adc08274
[[ "$(git rev-parse "$base^{tree}")" == 9a7806ef88bb7452e1d137048f7b5b439547893c ]]
[[ "$(git rev-parse "$pin:src")" == bdbde5d7dbbece7035d350a02891de8e59e17daf ]]
[[ "$(git rev-parse HEAD:src)" == bdbde5d7dbbece7035d350a02891de8e59e17daf ]]
git merge-base --is-ancestor "$base" HEAD
if git diff --name-only "$base" HEAD | grep -Ev '^native/ios/qualification/canonical-scene/|^\.github/workflows/highway-native-canonical-scene-qualification\.yml$'; then
  echo 'Unexpected non-qualification source change' >&2;exit 1
fi
git diff --quiet HEAD --
[[ $# == 3 ]] || { echo 'Usage: verify-canonical-scene.sh --linux-host|--apple-host|--iphoneos-sdk|--apple-metal CANONICAL_TRAJECTORY SCENE_DIR' >&2;exit 2; }
mode=$1;trajectory=$2;fixture=$3
case "$mode" in
--linux-host)
 [[ "$(uname -s)/$(uname -m)" == Linux/x86_64 ]]
 # Local actual source-byte/overlap verification, not a purported GitHub
 # receipt. The actual old run transport is validated only by CI.
 python3 "$here/canonical_scene_reference.py" local-link "$trajectory" "$fixture/wheel-oracle.json" "$fixture/crest-oracle.json";;
--apple-host|--iphoneos-sdk|--apple-metal)
 [[ "$(uname -s)/$(uname -m)" == Darwin/arm64 ]]
 python3 "$here/canonical_scene_reference.py" verify-scene "$trajectory" "$fixture";;
*) echo 'unknown qualification mode' >&2;exit 2;;
esac
head=$(git rev-parse HEAD)
ios="$root/native/ios";core="$ios/core/physics";renderer="$ios/renderer";input="$ios/platform/input";vehicle="$renderer/live/vehicle/tests"
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT
# Existing exact source owners and fixture tests; only oracle transport is
# different. No duplicate strict test and no candidate-derived source rows.
physics=( "$core/math/PassReferenceTrig.swift" "$core/TickClock.swift" "$core/PassDrivetrain.swift" "$core/StockPassData.generated.swift"
 "$core/assists/PassAssists.swift" "$core/assists/PassAssistData.generated.swift"
 "$core/tires/PassTires.swift" "$core/tires/StockPassTireData.generated.swift"
 "$core/suspension/PassSuspension.swift" "$core/suspension/PassSuspensionData.generated.swift"
 "$core/integration/PassMotion.swift" "$core/integration/PassMotionData.generated.swift"
 "$core/route/CanyonPassRoute.swift" "$core/route/CanyonRouteData.generated.swift"
 "$core/rail/CanyonRailContact.swift" "$core/rail/StockRailData.generated.swift"
 "$core/session/GroundedPassSession.swift" "$core/session/PassSessionData.generated.swift"
 "$core/ride/GroundedCanyonRide.swift" "$core/ride/GroundedZxcSportLab.swift" "$core/frame/GroundedRideFrameAdapter.swift" )
binding=( "$input/LandscapeArrowInput.swift" "$input/LandscapeArrowData.generated.swift"
 "$input/surface/ArrowTouchDispatch.swift" "$input/surface/ArrowSurfaceLayout.swift" "$input/binding/ZxcSportTouchBinding.swift" )
diagnostics="$ios/platform/stage/diagnostics/NativePracticeDiagnostics.swift"
if [[ "$mode" == --linux-host || "$mode" == --apple-host ]];then
# Compile the unchanged crest/upright negative-control gate against the
# original authentic Linux source fixture, not a local Darwin math oracle.
swiftc -O -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules" \
 "${physics[@]}" "${binding[@]}" "$core/crest/tests/CrestChecks.swift" -o "$tmp/crest"
"$tmp/crest" "$fixture/crest-oracle.json" 2>&1 | tee "$tmp/crest.log"
grep -F 'NATIVE_CREST_PARITY_PASS ' "$tmp/crest.log"
grep -F 'NATIVE_CREST_LATER_TILTED_REFUSAL_PASS committed=2183 attempted=2184' "$tmp/crest.log"
# Exact original wheel/rack/mesh/tangent-support owner, including the
# integrated touch-binding and pure-roll/gap/readout negative controls.
swiftc -O -D HIGHWAY_CONTACT_SUPPORT_HOST_ONLY -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules" \
 "$renderer/NativeRendererMath.swift" "${physics[@]}" "${binding[@]}" "$diagnostics" "$vehicle/WheelRackChecks.swift" -o "$tmp/wheel"
"$tmp/wheel" "$fixture/wheel-oracle.json" "$renderer/assets/ZxcMobile.json" "$renderer/assets/materials/ZxcMobile.materials.json" 2>&1 | tee "$tmp/wheel.log"
grep -F 'NATIVE_INTEGRATED_ROLLED_HOST_PASS exactTicks=500 ' "$tmp/wheel.log"
grep -F 'NATIVE_STEERED_WHEEL_PASS samples=2698 ' "$tmp/wheel.log"
 if [[ "$mode" == --linux-host ]];then
  echo "NATIVE_CANONICAL_SCENE_LINUX_HOST_PASS source=$head canonical=$base no Apple/GPU/device claim"
 else
  echo "NATIVE_CANONICAL_SCENE_APPLE_HOST_PASS source=$head canonical=$base authentic Linux source fixtures on Apple, no GPU/device claim"
 fi
elif [[ "$mode" == --iphoneos-sdk ]];then
 # Real DEVICE SDK, explicitly not the existing simulator-only --ios-sdk
 # wrapper. Typecheck the same inactive live/vehicle/physics/input owners;
 # compile all actual shader entrypoint files targeting iphoneos. No app.
 sdk=$(xcrun --sdk iphoneos --show-sdk-path)
 [[ "$sdk" == */iPhoneOS*.sdk ]]
 printf 'Actual device SDK: %s (%s)\n' "$sdk" "$(xcrun --sdk iphoneos --show-sdk-version)"
 scene=( "$core/../SliceAsset.swift" "$renderer/NativeRendererMath.swift" "$renderer/MetalGeometry.swift"
  "$renderer/scenery/CanyonSceneryData.swift" "$renderer/scenery/CanyonScenery.swift"
  "$renderer/scenery/full/CanyonFullSceneryData.swift" "$renderer/scenery/full/CanyonFullSceneryMetal.swift" "$renderer/scenery/full/CanyonFullRibbon.swift"
  "$renderer/live/CanyonLiveCoverage.swift" "$renderer/live/GroundedSceneProjection.swift" "$renderer/live/GroundedFullSceneProjection.swift"
  "$renderer/materials/ZxcMaterialResource.swift" "$renderer/materials/ZxcMaterialMetal.swift" "$renderer/live/vehicle/ZxcLiveVehicleMetal.swift" )
 xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios16.0 -sdk "$sdk" \
   -module-cache-path "$tmp/device-modules" "${physics[@]}" "${binding[@]}" "${scene[@]}" "$diagnostics" "$input/surface/NativeArrowTouchSurface.swift"
 echo 'NATIVE_CANONICAL_SCENE_DEVICE_SWIFT_TYPECHECK_PASS arm64-apple-ios16.0'
 xcrun --sdk iphoneos metal -c "$renderer/scenery/CanyonScenery.metal" -o "$tmp/device-canyon.air"
 xcrun --sdk iphoneos metal -c "$renderer/NativeShaders.metal" -o "$tmp/device-road.air"
 xcrun --sdk iphoneos metal -c "$renderer/materials/ZxcMaterialShaders.metal" -o "$tmp/device-material.air"
 xcrun --sdk iphoneos metallib "$tmp/device-canyon.air" "$tmp/device-road.air" "$tmp/device-material.air" -o "$tmp/device.metallib"
 test -s "$tmp/device.metallib"
 echo 'NATIVE_CANONICAL_SCENE_IPHONEOS_SDK_PASS arm64-apple-ios16.0 typecheck + actual iphoneos shader library; not device runtime'
elif [[ "$mode" == --apple-metal ]];then
 # Reuse actual existing Apple Metal test executables and original visual
 # source geometry assertions. A CPU-only or SDK-only fallback is not a pass.
 bash "$vehicle/verify-zxc-live-vehicle.sh" 2>&1 | tee "$tmp/vehicle-metal.log"
 grep -F 'NATIVE_ZXC_LIVE_MATERIAL_SPLIT_METAL_PASS neutralDiff=0 ' "$tmp/vehicle-metal.log"
 [[ $(grep -c 'NATIVE_ZXC_ROLLED_EQUIPPED_METAL_PASS ' "$tmp/vehicle-metal.log") -eq 2 ]]
 grep -E 'NATIVE_ZXC_ROLLED_EQUIPPED_METAL_PASS .*steeredFrames=[1-9][0-9]* ' "$tmp/vehicle-metal.log"
 bash "$renderer/live/tests/verify-zxc-full-scene-projection.sh" 2>&1 | tee "$tmp/full-metal.log"
 grep -F 'NATIVE_ZXC_V2_SOURCE_COVERAGE_PASS ' "$tmp/full-metal.log"
 grep -F 'NATIVE_ZXC_V2_BOUND_SCENE_METAL_PASS ' "$tmp/full-metal.log"
 echo "NATIVE_CANONICAL_SCENE_ACTUAL_METAL_PASS source=$head canonical=$base macOS arm64 only; no actual iPhone/device runtime"
fi
[[ "$(git rev-parse HEAD)" == "$head" ]]
git diff --quiet HEAD --
