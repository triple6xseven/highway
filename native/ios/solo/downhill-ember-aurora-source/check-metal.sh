#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);name=$1;flag=$(printf %s "$name" | tr '[:lower:]' '[:upper:]');repo=$(realpath "$2");base=$(realpath "$3");physics=$(realpath "$4");render=$(realpath "$5");fixture=$(realpath "$6");stock=$(realpath "$7");out=$8
[[ "$name" == Ember || "$name" == Aurora ]];[[ $(uname -s) == Darwin && ! -e "$out" ]];mkdir -p "$out";out=$(realpath "$out")
old="$repo/native/ios/solo/original-gameplay-downhill-apple/default-metal/CanyonScenery.metal";shared="$repo/native/ios/solo/original-gameplay-product/SaffronScene.metal.txt"
echo "d876131cedb4ac8f4e6c7225fe8f75115f1bbef38c62a90b26f1e00062ca48d4  $old" | shasum -a 256 -c
echo "a425e4992856c5fa58408bf9d8a56057e9ef822c15fefd69b8b40ac3aeb898cd  $shared" | shasum -a 256 -c
cp "$shared" "$out/SaffronScene.metal"
for lib in Canyon Shared "$name";do
  case "$lib" in Canyon) src="$old";;Shared) src="$out/SaffronScene.metal";;*) src="$here/$name"Scene.metal;;esac
  xcrun --sdk macosx metal -c "$src" -o "$out/$lib.air"
  xcrun --sdk macosx metallib "$out/$lib.air" -o "$out/$lib.metallib"
done
xcrun --sdk iphoneos metal -c -mios-version-min=16.0 "$here/${name}Scene.metal" -o "$out/$name-ios.air"
xcrun --sdk iphoneos metallib "$out/$name-ios.air" -o "$out/$name-ios.metallib"
echo "${flag}_IPHONEOS_STOCK_SKY_METAL_COMPILE_PASS"
common=(PassReferenceTrig TickClock PassDrivetrain StockPassData.generated PassAssists PassAssistData.generated PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated PassMotion PassMotionData.generated Node24RelaxationExp StockRailData.generated PassSessionData.generated CanyonPassRoute CanyonRouteData.generated CanyonRailContact GroundedCanyonRide SaffronRoadRibbon SaffronPassRoute SaffronRouteData.generated)
files=();for n in "${common[@]}";do files+=("$base/$n.swift");done
for n in GroundedPassSession "Grounded${name}Ride" "${name}PassRoute" "${name}RailContact" "${name}RouteData.generated";do files+=("$physics/$n.swift");done
for n in ExactNativeRendererMath ExactCanyonCulling ExactCanyonSceneryUniforms "${name}RenderDomain" "${name}RuntimePackets" "${name}RuntimeSceneRenderer";do files+=("$render/$n.swift");done
flags=(-swift-version 5 -parse-as-library -D "HIGHWAY_NATIVE_${flag}_ROUTE" -D "HIGHWAY_NATIVE_${flag}_PERIODIC_RENDER")
xcrun --sdk iphoneos swiftc -target arm64-apple-ios16.0 -sdk "$(xcrun --sdk iphoneos --show-sdk-path)" "${flags[@]}" -emit-module -module-name "Private${name}Metal" "${files[@]}" -o "$out/Private${name}Metal.swiftmodule"
xcrun --sdk macosx swiftc -O -whole-module-optimization "${flags[@]}" "${files[@]}" "$here/${name}MetalChecks.swift" -o "$out/route-metal-check"
args=("$fixture/drive.json" "$fixture/scene" "$stock" "$out/Canyon.metallib" "$out/Shared.metallib" "$out/$name.metallib")
if [[ "$name" == Aurora ]];then
 xcrun --sdk macosx metal -c "$here/AuroraSceneWithoutRibbon.witness.metal" -o "$out/AuroraControl.air"
 xcrun --sdk macosx metallib "$out/AuroraControl.air" -o "$out/AuroraControl.metallib"
 args+=("$out/AuroraControl.metallib")
fi
"$out/route-metal-check" "${args[@]}" "$out/readback"
