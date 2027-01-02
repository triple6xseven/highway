#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); repo=$(realpath "$1"); base=$(realpath "$2"); physics=$(realpath "$3"); render=$(realpath "$4"); fixture=$(realpath "$5"); stock=$(realpath "$6"); out=$7
[[ $(uname -s) == Darwin && ! -e "$out" ]];mkdir -p "$out";out=$(realpath "$out")
old="$repo/native/ios/solo/original-gameplay-downhill-apple/default-metal/CanyonScenery.metal";shared="$repo/native/ios/solo/original-gameplay-product/SaffronScene.metal.txt"
echo "d876131cedb4ac8f4e6c7225fe8f75115f1bbef38c62a90b26f1e00062ca48d4  $old" | shasum -a 256 -c
echo "a425e4992856c5fa58408bf9d8a56057e9ef822c15fefd69b8b40ac3aeb898cd  $shared" | shasum -a 256 -c
cp "$shared" "$out/SaffronScene.metal"
for name in Canyon Shared Orchard;do
  case "$name" in Canyon) src="$old";;Shared) src="$out/SaffronScene.metal";;Orchard) src="$here/OrchardScene.metal";;esac
  xcrun --sdk macosx metal -c "$src" -o "$out/$name.air"
  xcrun --sdk macosx metallib "$out/$name.air" -o "$out/$name.metallib"
done
# New fragment also compiles for the actual iPhoneOS SDK; not a device draw.
xcrun --sdk iphoneos metal -c -mios-version-min=16.0 "$here/OrchardScene.metal" -o "$out/Orchard-ios.air"
xcrun --sdk iphoneos metallib "$out/Orchard-ios.air" -o "$out/Orchard-ios.metallib"
echo ORCHARD_IPHONEOS_STOCK_SKY_METAL_COMPILE_PASS
common=(PassReferenceTrig TickClock PassDrivetrain StockPassData.generated PassAssists PassAssistData.generated PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated PassMotion PassMotionData.generated Node24RelaxationExp StockRailData.generated PassSessionData.generated CanyonPassRoute CanyonRouteData.generated CanyonRailContact GroundedCanyonRide SaffronRoadRibbon SaffronPassRoute SaffronRouteData.generated)
files=();for name in "${common[@]}";do files+=("$base/$name.swift");done
for name in GroundedPassSession GroundedOrchardRide OrchardPassRoute OrchardRailContact OrchardRouteData.generated;do files+=("$physics/$name.swift");done
for name in ExactNativeRendererMath ExactCanyonCulling ExactCanyonSceneryUniforms OrchardRenderDomain OrchardRuntimePackets OrchardRuntimeSceneRenderer;do files+=("$render/$name.swift");done
flags=(-swift-version 5 -parse-as-library -D HIGHWAY_NATIVE_ORCHARD_ROUTE -D HIGHWAY_NATIVE_ORCHARD_PERIODIC_RENDER)
# Real iPhoneOS SDK typecheck of the same renderer subset; no app assembly.
xcrun --sdk iphoneos swiftc -target arm64-apple-ios16.0 -sdk "$(xcrun --sdk iphoneos --show-sdk-path)" "${flags[@]}" -emit-module -module-name PrivateOrchardMetal "${files[@]}" -o "$out/PrivateOrchardMetal.swiftmodule"
xcrun --sdk macosx swiftc -O -whole-module-optimization "${flags[@]}" "${files[@]}" "$here/OrchardMetalChecks.swift" -o "$out/orchard-metal-check"
"$out/orchard-metal-check" "$fixture/drive.json" "$fixture/scene" "$stock" "$out/Canyon.metallib" "$out/Shared.metallib" "$out/Orchard.metallib" "$out/readback"
