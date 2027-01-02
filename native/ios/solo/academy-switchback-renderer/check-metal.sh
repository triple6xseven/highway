#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);repo=$(realpath "$1");selected=$(realpath "$2");fixtures=$(realpath "$3");assets=$(realpath "$4");out=$5
[[ $(uname -s) == Darwin && ! -e "$out" ]];mkdir -p "$out";out=$(realpath "$out")
python3 -B "$here/verify-selected.py" "$selected"
python3 -B "$here/verify-physical-fixtures.py" "$fixtures"
printf '%s  %s\n' ce21449f0245f08a924b5e7b50459312d38c6f33d345aeead648758c7b2f2b8d "$fixtures/MANIFEST.json" 5085173a2023438ddc1b7782c7fa9666a5662618578cd93587352262f8eda27e "$assets/SwitchbackAdditionalV1/switchback-resources.json" | shasum -a 256 -c
xcodebuild -version | tee "$out/xcode.txt";xcrun --sdk macosx --find metal;xcrun --sdk iphoneos --find metal
zxc="$repo/native/ios/renderer/materials/ZxcMaterialShaders.metal";legacy="$repo/native/ios/solo/vehicle-materials/LegacyFleetStock.metal"
printf '%s  %s\n' 067de9093b9f774a296d8b3549dd804fe7b3bfc6dcb8e19a1a3c143b85aeb659 "$zxc" 22520f879db40b9f6a50b54a8d3b37644c0face7d04a0053dbbab56d3641deda "$legacy" | shasum -a 256 -c
for name in Switchback Zxc Legacy;do case "$name" in Switchback) src="$here/SwitchbackScene.metal";;Zxc) src="$zxc";;Legacy) src="$legacy";;esac
 xcrun --sdk macosx metal -c "$src" -o "$out/$name.air";xcrun --sdk macosx metallib "$out/$name.air" -o "$out/$name.metallib"
done
xcrun --sdk iphoneos metal -c -mios-version-min=16.0 "$here/SwitchbackScene.metal" -o "$out/Switchback-ios.air";xcrun --sdk iphoneos metallib "$out/Switchback-ios.air" -o "$out/Switchback-ios.metallib"
names=(PassReferenceTrig TickClock PassDrivetrain StockPassData.generated PassAssists PassAssistData.generated PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated PassMotion PassMotionData.generated Node24RelaxationExp StockRailData.generated PassSessionData.generated GroundedPassSession CanyonPassRoute CanyonRouteData.generated CanyonRailContact GroundedCanyonRide SoloDrift Academy SoloHighwayRoute SoloHighwaySceneryPlan SoloHighwayLifePlan SoloHighwayTraffic SoloHighwaySceneryAssets NativeRendererMath ZxcMaterialResource ZxcMaterialMetal FleetStockResources FleetStockMetal LegacyFleetParameters LegacyFleetMetal NativeAcademyRenderDomain SwitchbackSceneMetal)
files=();for n in "${names[@]}";do files+=("$selected/$n.swift");done
flags=(-swift-version 5 -parse-as-library -D HIGHWAY_NATIVE_SWITCHBACK_SOURCE -D HIGHWAY_NATIVE_ORIGINAL_GARAGE_FLEET)
xcrun --sdk iphoneos swiftc -target arm64-apple-ios16.0 -sdk "$(xcrun --sdk iphoneos --show-sdk-path)" "${flags[@]}" -module-cache-path "$out/ios-cache" -emit-module -module-name PrivateSwitchbackScene "${files[@]}" -o "$out/PrivateSwitchbackScene.swiftmodule"
echo SWITCHBACK_PRIVATE_IPHONEOS_SCENE_TYPECHECK_PASS | tee "$out/iphoneos-sdk.txt"
xcrun --sdk macosx swiftc -O -whole-module-optimization "${flags[@]}" -module-cache-path "$out/mac-cache" "${files[@]}" "$here/SwitchbackMetalChecks.swift" -o "$out/switchback-metal-check"
"$out/switchback-metal-check" "$fixtures" "$assets" "$repo/native/ios/renderer/assets/ZxcMobile.json" "$repo/native/ios/renderer/assets/materials/ZxcMobile.materials.json" "$out/Switchback.metallib" "$out/Zxc.metallib" "$out/Legacy.metallib" "$out/readback" | tee "$out/metal-results.txt"
